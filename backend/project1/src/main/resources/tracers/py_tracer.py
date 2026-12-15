import collections
import io
import json
import math
import os
import sys
import traceback
import types


class StepLimitExceeded(BaseException):
    pass


class BoundedStdout(io.TextIOBase):
    def __init__(self, max_bytes):
        self.max_bytes = max_bytes
        self.chunks = []
        self.total_bytes = 0
        self.truncated = False

    def write(self, s):
        if not isinstance(s, str):
            s = str(s)
        encoded = s.encode("utf-8", errors="replace")
        remaining = self.max_bytes - self.total_bytes
        if remaining > 0:
            if len(encoded) <= remaining:
                self.chunks.append(s)
                self.total_bytes += len(encoded)
            else:
                clipped = encoded[:remaining].decode("utf-8", errors="ignore")
                self.chunks.append(clipped)
                self.total_bytes = self.max_bytes
                self.truncated = True
        else:
            self.truncated = True
        return len(s)

    def flush(self):
        pass

    def getvalue(self):
        return "".join(self.chunks)


SKIP_TYPES = (
    types.FunctionType,
    types.ModuleType,
    types.BuiltinFunctionType,
    types.BuiltinMethodType,
    types.MethodType,
    type,
)


def is_skip_value(val):
    if isinstance(val, SKIP_TYPES):
        return True
    # Also skip typing/abc/internal helper objects
    cls = type(val)
    mod = getattr(cls, "__module__", "")
    if mod in ("builtins", "types", "typing", "importlib", "_frozen_importlib"):
        if not isinstance(val, (int, float, bool, str, list, tuple, dict, set, type(None))):
            return True
    return False


def is_user_instance(val):
    if isinstance(val, (int, float, bool, str, list, tuple, dict, set, collections.deque, type(None))):
        return False
    if isinstance(val, SKIP_TYPES):
        return False
    return hasattr(val, "__dict__")


def convert_value(val, heap, max_heap, max_elems, depth=0):
    if val is None:
        return {"type": "null"}
    if isinstance(val, bool):
        return {"type": "bool", "value": val}
    if isinstance(val, int):
        return {"type": "int", "value": val}
    if isinstance(val, float):
        return {"type": "double", "value": val if math.isfinite(val) else str(val)}
    if isinstance(val, str):
        return {"type": "string", "value": val}

    if isinstance(val, collections.deque):
        items = [convert_value(x, heap, max_heap, max_elems, depth + 1) for x in list(val)[:max_elems]]
        return {"type": "array", "kind": "queue", "elements": items}

    if isinstance(val, (list, tuple)):
        sliced = val[:max_elems]
        if len(sliced) > 0 and all(isinstance(row, (list, tuple)) for row in sliced):
            rows = []
            for row in sliced:
                row_items = [convert_value(c, heap, max_heap, max_elems, depth + 1) for c in row[:max_elems]]
                rows.append({"type": "array", "elements": row_items})
            return {"type": "array2d", "elements": rows}
        items = [convert_value(x, heap, max_heap, max_elems, depth + 1) for x in sliced]
        return {"type": "array", "kind": "list", "elements": items}

    if isinstance(val, set):
        items = [convert_value(x, heap, max_heap, max_elems, depth + 1) for x in list(val)[:max_elems]]
        return {"type": "array", "kind": "set", "elements": items}

    if isinstance(val, dict):
        if depth >= 3:
            return {"type": "object", "class": "dict", "fields": {}}
        fields = {}
        for idx, (k, v) in enumerate(val.items()):
            if idx >= max_elems:
                break
            fields[str(k)] = convert_value(v, heap, max_heap, max_elems, depth + 1)
        return {"type": "object", "class": "dict", "fields": fields}

    if is_user_instance(val):
        obj_id = str(id(val))
        if obj_id in heap:
            return {"type": "ref", "id": obj_id}
        if len(heap) >= max_heap:
            return {"type": "ref", "id": obj_id}
        cls_name = type(val).__name__
        heap[obj_id] = {"type": "object", "class": cls_name, "fields": {}}
        fields = {}
        for k, v in val.__dict__.items():
            if k.startswith("__") and k.endswith("__"):
                continue
            if is_skip_value(v):
                continue
            fields[k] = convert_value(v, heap, max_heap, max_elems, depth + 1)
        heap[obj_id] = {"type": "object", "class": cls_name, "fields": fields}
        return {"type": "ref", "id": obj_id}

    return {"type": "string", "value": repr(val)}


def main():
    if len(sys.argv) < 7:
        sys.exit(2)

    user_file = os.path.abspath(sys.argv[1])
    output_file = os.path.abspath(sys.argv[2])
    max_steps = int(sys.argv[3])
    max_output_bytes = int(sys.argv[4])
    max_heap = int(sys.argv[5])
    max_elems = int(sys.argv[6])

    with open(user_file, "r", encoding="utf-8") as f:
        source = f.read()

    steps = []
    truncated = False
    error_obj = None
    captured_stdout = BoundedStdout(max_output_bytes)

    try:
        compiled = compile(source, user_file, "exec")
    except SyntaxError as e:
        msg = e.msg or str(e)
        if e.text:
            msg = f"{msg}: {e.text.strip()}"
        result = {
            "language": "python",
            "steps": [],
            "stdout": "",
            "error": {
                "type": "compile",
                "message": msg,
                "line": e.lineno,
            },
            "truncated": False,
        }
        with open(output_file, "w", encoding="utf-8") as out:
            json.dump(result, out)
        return

    frame_call_ids = {}
    next_call_id = 1
    skip_code_names = {"<listcomp>", "<dictcomp>", "<setcomp>", "<genexpr>"}

    def is_user_frame(frame):
        if frame is None:
            return False
        if os.path.abspath(frame.f_code.co_filename) != user_file:
            return False
        if frame.f_code.co_name in skip_code_names:
            return False
        return True

    def get_user_chain(top_frame):
        chain = []
        f = top_frame
        while f is not None:
            if is_user_frame(f):
                chain.append(f)
            f = f.f_back
        chain.reverse()
        return chain

    def extract_locals(frame, heap):
        locs = {}
        for k, v in frame.f_locals.items():
            if k.startswith("__") and k.endswith("__"):
                continue
            if is_skip_value(v):
                continue
            locs[k] = convert_value(v, heap, max_heap, max_elems, 0)
        return locs

    def build_step(top_frame, event_name, call_id, parent_call_id, ret_val=None):
        heap = {}
        chain = get_user_chain(top_frame)
        stack = []
        for f in chain:
            fid = frame_call_ids.get(id(f))
            fn_name = f.f_code.co_name
            if fn_name == "<module>":
                fn_name = "main"
            stack.append({
                "function": fn_name,
                "line": f.f_lineno,
                "callId": fid,
                "locals": extract_locals(f, heap),
            })
        step = {
            "line": top_frame.f_lineno,
            "event": event_name,
            "stack": stack,
            "stdout": captured_stdout.getvalue(),
            "callId": call_id,
        }
        if parent_call_id is not None:
            step["parentCallId"] = parent_call_id
        if heap:
            step["heap"] = heap
        if ret_val is not None:
            step["returnValue"] = ret_val
        return step

    def trace_fn(frame, event, arg):
        nonlocal next_call_id, truncated
        if not is_user_frame(frame):
            return None

        if len(steps) >= max_steps:
            truncated = True
            raise StepLimitExceeded()

        fid_key = id(frame)
        if fid_key not in frame_call_ids:
            frame_call_ids[fid_key] = next_call_id
            next_call_id += 1

        call_id = frame_call_ids[fid_key]
        parent_frame = frame.f_back
        while parent_frame is not None and not is_user_frame(parent_frame):
            parent_frame = parent_frame.f_back
        parent_call_id = frame_call_ids.get(id(parent_frame)) if parent_frame is not None else None

        if event == "call":
            # Avoid noisy call step for top-level module; record call for user functions
            if frame.f_code.co_name != "<module>":
                steps.append(build_step(frame, "call", call_id, parent_call_id))
            return trace_fn

        if event == "line":
            steps.append(build_step(frame, "step", call_id, parent_call_id))
            return trace_fn

        if event == "return":
            ret_heap = {}
            ret_val = None
            if frame.f_code.co_name != "<module>" and arg is not None and not is_skip_value(arg):
                ret_val = convert_value(arg, ret_heap, max_heap, max_elems, 0)
            step = build_step(frame, "return", call_id, parent_call_id, ret_val)
            if ret_heap:
                merged_heap = step.get("heap", {})
                merged_heap.update(ret_heap)
                step["heap"] = merged_heap
            steps.append(step)
            frame_call_ids.pop(fid_key, None)
            return trace_fn

        return trace_fn

    user_globals = {"__name__": "__main__", "__file__": user_file}
    old_stdout = sys.stdout
    sys.stdout = captured_stdout
    try:
        sys.settrace(trace_fn)
        exec(compiled, user_globals, user_globals)
    except StepLimitExceeded:
        truncated = True
    except BaseException as exc:
        sys.settrace(None)
        tb = exc.__traceback__
        user_line = None
        last_user_frame = None
        while tb is not None:
            if os.path.abspath(tb.tb_frame.f_code.co_filename) == user_file:
                user_line = tb.tb_lineno
                last_user_frame = tb.tb_frame
            tb = tb.tb_next

        exc_msg = f"{type(exc).__name__}: {exc}" if str(exc) else type(exc).__name__
        if last_user_frame is not None and len(steps) < max_steps:
            cid = frame_call_ids.get(id(last_user_frame))
            steps.append(build_step(last_user_frame, "exception", cid, None))
        error_obj = {
            "type": "runtime",
            "message": exc_msg,
            "line": user_line,
        }
    finally:
        sys.settrace(None)
        sys.stdout = old_stdout

    final_stdout = captured_stdout.getvalue()
    if steps and len(final_stdout) > len(steps[-1].get("stdout", "")):
        steps[-1]["stdout"] = final_stdout

    result = {
        "language": "python",
        "steps": steps,
        "stdout": final_stdout,
        "error": error_obj,
        "truncated": truncated or captured_stdout.truncated,
    }
    with open(output_file, "w", encoding="utf-8") as out:
        json.dump(result, out)


if __name__ == "__main__":
    main()
