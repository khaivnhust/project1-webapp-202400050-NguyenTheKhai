import json
import math
import os
import re
import shlex
import gdb


def clean_type_name(name):
    if not name:
        return "struct"
    name = re.sub(r"\b(struct|class|const|volatile)\s+", "", name).strip()
    return name or "struct"


def read_stdout_file(path, max_bytes):
    if not path or not os.path.exists(path):
        return "", False
    try:
        with open(path, "rb") as f:
            data = f.read(max_bytes + 1)
        truncated = len(data) > max_bytes
        if truncated:
            data = data[:max_bytes]
        return data.decode("utf-8", errors="replace"), truncated
    except OSError:
        return "", False


def safe_lazy_string(obj):
    if obj is None:
        return ""
    try:
        if hasattr(obj, "value"):
            return obj.value().string(errors="replace")
    except Exception:
        pass
    try:
        return str(obj)
    except Exception:
        return ""


def convert_gdb_value(val, heap, max_heap, max_elems, depth=0):
    if depth > 6:
        return {"type": "string", "value": "..."}
    try:
        t = val.type.strip_typedefs()
    except Exception:
        return {"type": "null"}

    # Dereference C++ references
    if t.code == gdb.TYPE_CODE_REF or (hasattr(gdb, "TYPE_CODE_RVALUE_REF") and t.code == gdb.TYPE_CODE_RVALUE_REF):
        try:
            return convert_gdb_value(val.referenced_value(), heap, max_heap, max_elems, depth)
        except Exception:
            return {"type": "null"}

    if t.code == gdb.TYPE_CODE_BOOL:
        try:
            return {"type": "bool", "value": bool(val)}
        except Exception:
            return {"type": "bool", "value": False}

    if t.code == gdb.TYPE_CODE_INT:
        try:
            iv = int(val)
            raw_name = (val.type.name or t.name or "").strip()
            if raw_name == "char" and t.sizeof == 1:
                ch = chr(iv & 0xFF) if 32 <= (iv & 0xFF) <= 126 else f"\\x{iv & 0xFF:02x}"
                return {"type": "char", "value": ch}
            return {"type": "int", "value": iv}
        except Exception:
            return {"type": "int", "value": 0}

    if t.code == gdb.TYPE_CODE_FLT:
        try:
            fv = float(val)
            return {"type": "double", "value": fv if math.isfinite(fv) else str(fv)}
        except Exception:
            return {"type": "double", "value": 0.0}

    if t.code == gdb.TYPE_CODE_ENUM:
        try:
            return {"type": "string", "value": str(val)}
        except Exception:
            return {"type": "int", "value": 0}

    if t.code == gdb.TYPE_CODE_ARRAY:
        try:
            target = t.target().strip_typedefs()
            lo, hi = t.range()
            length = max(0, hi - lo + 1)
            raw_target_name = (t.target().name or target.name or "").strip()
            if raw_target_name == "char" and target.sizeof == 1:
                try:
                    s = val.string(errors="replace")
                    return {"type": "string", "value": s[:max_elems]}
                except Exception:
                    pass

            limit = min(length, max_elems)
            if target.code == gdb.TYPE_CODE_ARRAY:
                rows = []
                for i in range(limit):
                    rows.append(convert_gdb_value(val[lo + i], heap, max_heap, max_elems, depth + 1))
                return {"type": "array2d", "elements": rows}

            elems = []
            for i in range(limit):
                elems.append(convert_gdb_value(val[lo + i], heap, max_heap, max_elems, depth + 1))
            return {"type": "array", "elements": elems}
        except Exception:
            return {"type": "array", "elements": []}

    if t.code == gdb.TYPE_CODE_PTR:
        try:
            addr = int(val)
        except Exception:
            return {"type": "null"}
        if addr == 0:
            return {"type": "null"}
        try:
            target = t.target().strip_typedefs()
            raw_target_name = (t.target().name or target.name or "").strip()
            if raw_target_name == "char" and target.sizeof == 1:
                try:
                    s = val.string(length=128, errors="replace")
                    return {"type": "string", "value": s}
                except Exception:
                    return {"type": "string", "value": hex(addr)}

            if target.code == gdb.TYPE_CODE_STRUCT:
                obj_id = hex(addr)
                if obj_id in heap:
                    return {"type": "ref", "id": obj_id}
                if len(heap) >= max_heap:
                    return {"type": "ref", "id": obj_id}
                try:
                    deref = val.dereference()
                    # Touch memory to validate pointer before registering in heap
                    cls_name = clean_type_name(target.name or str(target))
                    heap[obj_id] = {"type": "object", "class": cls_name, "fields": {}}
                    fields = extract_struct_fields(deref, target, heap, max_heap, max_elems, depth + 1)
                    heap[obj_id] = {"type": "object", "class": cls_name, "fields": fields}
                    return {"type": "ref", "id": obj_id}
                except Exception:
                    heap.pop(obj_id, None)
                    return {"type": "string", "value": hex(addr)}
        except Exception:
            pass
        return {"type": "string", "value": hex(addr)}

    if t.code == gdb.TYPE_CODE_STRUCT or t.code == gdb.TYPE_CODE_UNION:
        type_str = str(t)

        # Try GDB pretty printers for C++ STL containers & strings
        vis = None
        try:
            vis = gdb.default_visualizer(val)
        except Exception:
            vis = None

        if vis is not None:
            vis_name = type(vis).__name__

            if "StringPrinter" in vis_name or "basic_string" in type_str:
                try:
                    s = safe_lazy_string(vis.to_string())
                    return {"type": "string", "value": s}
                except Exception:
                    pass

            if (
                "VectorPrinter" in vis_name
                or "DequePrinter" in vis_name
                or "ListPrinter" in vis_name
                or "StackOrQueuePrinter" in vis_name
                or "SetPrinter" in vis_name
                or "ArrayPrinter" in vis_name
                or "PriorityQueuePrinter" in vis_name
            ):
                kind = "list"
                if "std::queue" in type_str or "std::priority_queue" in type_str or "DequePrinter" in vis_name:
                    kind = "queue"
                elif "std::stack" in type_str:
                    kind = "stack"
                elif "SetPrinter" in vis_name:
                    kind = "set"

                elems = []
                is_2d = False
                try:
                    if hasattr(vis, "children"):
                        for idx, (_, child_val) in enumerate(vis.children()):
                            if idx >= max_elems:
                                break
                            conv = convert_gdb_value(child_val, heap, max_heap, max_elems, depth + 1)
                            elems.append(conv)
                        if elems and all(e.get("type") == "array" for e in elems):
                            is_2d = True
                except Exception:
                    pass

                if is_2d:
                    return {"type": "array2d", "elements": elems}
                return {"type": "array", "kind": kind, "elements": elems}

            if "MapPrinter" in vis_name:
                fields = {}
                try:
                    if hasattr(vis, "children"):
                        items = list(vis.children())
                        # StdMapPrinter yields alternating key/value pairs
                        i = 0
                        while i + 1 < len(items) and len(fields) < max_elems:
                            k_val = convert_gdb_value(items[i][1], heap, max_heap, max_elems, depth + 1)
                            v_val = convert_gdb_value(items[i + 1][1], heap, max_heap, max_elems, depth + 1)
                            k_str = str(k_val.get("value", i))
                            fields[k_str] = v_val
                            i += 2
                except Exception:
                    pass
                return {"type": "object", "class": "map", "fields": fields}

        # Fallback for std::pair or user structs
        cls_name = clean_type_name(t.name or type_str)
        if cls_name.startswith("std::") and not cls_name.startswith("std::pair"):
            return {"type": "object", "class": cls_name, "fields": {}}
        fields = extract_struct_fields(val, t, heap, max_heap, max_elems, depth + 1)
        return {"type": "object", "class": cls_name, "fields": fields}

    try:
        return {"type": "string", "value": str(val)}
    except Exception:
        return {"type": "null"}


def extract_struct_fields(val, t, heap, max_heap, max_elems, depth):
    fields = {}
    try:
        for f in t.fields():
            if not f.name or f.artificial:
                continue
            if hasattr(f, "bitpos") and f.bitpos is None:
                continue
            try:
                fval = val[f]
                fields[f.name] = convert_gdb_value(fval, heap, max_heap, max_elems, depth)
            except Exception:
                continue
    except Exception:
        pass
    return fields


def get_frame_id_key(frame):
    name = frame.name() or "unknown"
    try:
        rbp = int(frame.read_register("rbp"))
        return (name, rbp)
    except Exception:
        try:
            sp = int(frame.read_register("sp"))
            return (name, sp)
        except Exception:
            return (name, frame.level())


def is_user_frame(frame, source_basename):
    if frame is None:
        return False
    try:
        sal = frame.find_sal()
        if sal is None or sal.symtab is None or sal.line <= 0:
            return False
        return os.path.basename(sal.symtab.filename) == source_basename
    except Exception:
        return False


def collect_user_frames(source_basename):
    frames = []
    try:
        f = gdb.newest_frame()
        while f is not None:
            if is_user_frame(f, source_basename):
                frames.append(f)
            f = f.older()
    except Exception:
        pass
    frames.reverse()
    return frames


def extract_frame_locals(frame, current_line, heap, max_heap, max_elems):
    locals_map = {}
    seen = set()
    try:
        block = frame.block()
    except Exception:
        return locals_map

    while block is not None and not block.is_global and not block.is_static:
        for sym in block:
            if not (sym.is_variable or sym.is_argument):
                continue
            name = sym.name
            if not name or name in seen or name.startswith("__") or name == "this":
                continue
            # Skip uninitialized variables whose declaration line hasn't been reached yet
            if not sym.is_argument and sym.line > 0 and sym.line > current_line:
                continue
            seen.add(name)
            try:
                val = sym.value(frame)
                if val.is_optimized_out:
                    continue
                locals_map[name] = convert_gdb_value(val, heap, max_heap, max_elems, 0)
            except Exception:
                continue
        if block.function is not None:
            break
        block = block.superblock

    return locals_map


def try_eval_pure_return(frame, source_lines, current_line, heap, max_heap, max_elems):
    if current_line < 1 or current_line > len(source_lines):
        return None
    line_text = source_lines[current_line - 1].strip()
    m = re.match(r"^return\s+([^;]+);", line_text)
    if not m:
        return None
    expr = m.group(1).strip()
    # Never evaluate expressions with function calls or assignment/increment side effects
    if not expr or any(tok in expr for tok in ("(", ")", "++", "--", "=")):
        return None
    try:
        frame.select()
        val = gdb.parse_and_eval(expr)
        return convert_gdb_value(val, heap, max_heap, max_elems, 0)
    except Exception:
        return None


def main():
    source_file = os.environ.get("ALGO_SOURCE_FILE", "")
    output_json = os.environ.get("ALGO_OUTPUT_JSON", "trace.json")
    stdout_file = os.environ.get("ALGO_STDOUT_FILE", "stdout.txt")
    stdin_file = os.environ.get("ALGO_STDIN_FILE", "stdin.txt")
    language = os.environ.get("ALGO_LANGUAGE", "c")
    max_steps = int(os.environ.get("ALGO_MAX_STEPS", "5000"))
    max_output = int(os.environ.get("ALGO_MAX_OUTPUT", "65536"))
    max_heap = int(os.environ.get("ALGO_MAX_HEAP", "200"))
    max_elems = int(os.environ.get("ALGO_MAX_ELEMS", "200"))

    source_basename = os.path.basename(source_file)
    try:
        with open(source_file, "r", encoding="utf-8") as sf:
            source_lines = sf.readlines()
    except OSError:
        source_lines = []

    gdb.execute("set pagination off")
    gdb.execute("set confirm off")
    gdb.execute("set print elements 200")
    gdb.execute("set print null-stop on")
    gdb.execute("set debuginfod enabled off")

    # Skip system/STL headers and standard library internals when stepping
    for cmd in (
        "skip -gfi /usr/include/*",
        "skip -gfi /usr/include/*/*",
        "skip -gfi /usr/include/*/*/*",
        "skip -gfi /usr/include/*/*/*/*",
        "skip -gfi /usr/include/*/*/*/*/*",
        "skip -rfu ^std::",
        "skip -rfu ^__gnu_cxx::",
        "skip -rfu ^__cxxabiv1::",
    ):
        try:
            gdb.execute(cmd, to_string=True)
        except gdb.error:
            pass

    state = {"signal": None, "exited": False}

    def on_stop(event):
        if isinstance(event, gdb.SignalEvent):
            if event.stop_signal not in ("SIGTRAP", "SIGINT", "SIGWINCH", "SIGCHLD"):
                state["signal"] = event.stop_signal

    def on_exit(event):
        state["exited"] = True

    gdb.events.stop.connect(on_stop)
    gdb.events.exited.connect(on_exit)

    steps = []
    truncated = False
    error_obj = None

    frame_key_to_call_id = {}
    next_call_id = 1
    prev_keys = []
    pending_return_val_by_key = {}
    last_snapshot_sig = None

    try:
        start_cmd = f"start < {shlex.quote(stdin_file)} > {shlex.quote(stdout_file)}"
        gdb.execute(start_cmd, to_string=True)
    except gdb.error as e:
        result = {
            "language": language,
            "steps": [],
            "stdout": "",
            "error": {"type": "runtime", "message": f"Không thể khởi chạy chương trình: {e}", "line": None},
            "truncated": False,
        }
        with open(output_json, "w", encoding="utf-8") as out:
            json.dump(result, out)
        return

    finish_guard = 0

    while not state["exited"] and len(steps) < max_steps:
        if not gdb.selected_inferior().is_valid() or gdb.selected_thread() is None:
            break

        if state["signal"] is not None:
            sig = state["signal"]
            user_frames = collect_user_frames(source_basename)
            user_line = user_frames[-1].find_sal().line if user_frames else None
            stdout_text, _ = read_stdout_file(stdout_file, max_output)
            if user_frames:
                heap = {}
                stack_data = []
                for uf in user_frames:
                    ukey = get_frame_id_key(uf)
                    uline = uf.find_sal().line
                    stack_data.append({
                        "function": uf.name() or "unknown",
                        "line": uline,
                        "callId": frame_key_to_call_id.get(ukey),
                        "locals": extract_frame_locals(uf, uline, heap, max_heap, max_elems),
                    })
                top_cid = stack_data[-1]["callId"]
                parent_cid = stack_data[-2]["callId"] if len(stack_data) >= 2 else None
                step = {
                    "line": user_line,
                    "event": "exception",
                    "stack": stack_data,
                    "stdout": stdout_text,
                    "callId": top_cid,
                }
                if parent_cid is not None:
                    step["parentCallId"] = parent_cid
                if heap:
                    step["heap"] = heap
                steps.append(step)

            sig_desc = {
                "SIGFPE": "Lỗi số học (SIGFPE - ví dụ chia cho 0)",
                "SIGSEGV": "Lỗi truy cập bộ nhớ (SIGSEGV - con trỏ null hoặc vượt ngoài mảng)",
                "SIGABRT": "Chương trình bị hủy đột ngột (SIGABRT - lỗi runtime/ngoại lệ C++)",
                "SIGBUS": "Lỗi địa chỉ bộ nhớ (SIGBUS)",
            }.get(sig, f"Chương trình dừng do tín hiệu {sig}")
            error_obj = {"type": "runtime", "message": sig_desc, "line": user_line}
            break

        newest = gdb.newest_frame()
        if not is_user_frame(newest, source_basename):
            user_frames = collect_user_frames(source_basename)
            if not user_frames:
                # Program has left main(); let it finish cleanly so stdio flushes
                try:
                    gdb.execute("continue", to_string=True)
                except gdb.error:
                    pass
                break
            finish_guard += 1
            if finish_guard > 40:
                try:
                    gdb.execute("continue", to_string=True)
                except gdb.error:
                    pass
                break
            try:
                gdb.execute("finish", to_string=True)
            except gdb.error:
                break
            continue

        finish_guard = 0
        user_frames = collect_user_frames(source_basename)
        if not user_frames:
            break

        curr_keys = [get_frame_id_key(uf) for uf in user_frames]
        stdout_text, out_trunc = read_stdout_file(stdout_file, max_output)

        # Detect returned frames compared to previous stop
        if prev_keys and len(curr_keys) < len(prev_keys):
            for popped_idx in range(len(prev_keys) - 1, len(curr_keys) - 1, -1):
                popped_key = prev_keys[popped_idx]
                popped_cid = frame_key_to_call_id.pop(popped_key, None)
                parent_cid = frame_key_to_call_id.get(prev_keys[popped_idx - 1]) if popped_idx > 0 else None
                ret_info = pending_return_val_by_key.pop(popped_key, None)
                if steps and popped_cid is not None:
                    prev_step = steps[-1]
                    ret_step = {
                        "line": prev_step["line"],
                        "event": "return",
                        "stack": prev_step["stack"],
                        "stdout": stdout_text,
                        "callId": popped_cid,
                    }
                    if parent_cid is not None:
                        ret_step["parentCallId"] = parent_cid
                    if prev_step.get("heap"):
                        ret_step["heap"] = prev_step["heap"]
                    if ret_info is not None:
                        ret_step["returnValue"] = ret_info
                    steps.append(ret_step)

        # Assign call IDs to any newly entered user frames
        is_new_call = False
        for k in curr_keys:
            if k not in frame_key_to_call_id:
                frame_key_to_call_id[k] = next_call_id
                next_call_id += 1
                is_new_call = True

        heap = {}
        stack_data = []
        for uf, ukey in zip(user_frames, curr_keys):
            uline = uf.find_sal().line
            stack_data.append({
                "function": uf.name() or "unknown",
                "line": uline,
                "callId": frame_key_to_call_id[ukey],
                "locals": extract_frame_locals(uf, uline, heap, max_heap, max_elems),
            })

        top_frame = user_frames[-1]
        top_key = curr_keys[-1]
        top_line = top_frame.find_sal().line
        top_cid = frame_key_to_call_id[top_key]
        parent_cid = frame_key_to_call_id[curr_keys[-2]] if len(curr_keys) >= 2 else None

        # Check if this line is a pure return statement so we can capture returnValue
        if top_frame.name() != "main":
            ret_heap = {}
            rv = try_eval_pure_return(top_frame, source_lines, top_line, ret_heap, max_heap, max_elems)
            if rv is not None:
                pending_return_val_by_key[top_key] = rv

        event_name = "call" if is_new_call else "step"
        step = {
            "line": top_line,
            "event": event_name,
            "stack": stack_data,
            "stdout": stdout_text,
            "callId": top_cid,
        }
        if parent_cid is not None:
            step["parentCallId"] = parent_cid
        if heap:
            step["heap"] = heap

        snap_sig = json.dumps(
            (top_line, event_name, stack_data, heap, stdout_text),
            sort_keys=True,
        )
        if snap_sig != last_snapshot_sig:
            steps.append(step)
            last_snapshot_sig = snap_sig

        prev_keys = curr_keys

        if len(steps) >= max_steps:
            truncated = True
            break

        try:
            gdb.execute("step", to_string=True)
        except gdb.error:
            break

    final_stdout, out_trunc = read_stdout_file(stdout_file, max_output)
    if steps and len(final_stdout) > len(steps[-1].get("stdout", "")):
        steps[-1]["stdout"] = final_stdout

    # Emit final return step for main if exited normally without error
    if not error_obj and not truncated and steps and prev_keys:
        main_cid = frame_key_to_call_id.get(prev_keys[0])
        if main_cid is not None and steps[-1].get("event") != "return":
            last = steps[-1]
            ret_step = {
                "line": last["line"],
                "event": "return",
                "stack": last["stack"],
                "stdout": final_stdout,
                "callId": main_cid,
            }
            if last.get("heap"):
                ret_step["heap"] = last["heap"]
            steps.append(ret_step)

    result = {
        "language": language,
        "steps": steps,
        "stdout": final_stdout,
        "error": error_obj,
        "truncated": truncated or out_trunc,
    }
    with open(output_json, "w", encoding="utf-8") as out:
        json.dump(result, out)


if __name__ == "__main__":
    main()
