# Trực quan hóa thuật toán (Algorithm Visualizer)

Ứng dụng web cho phép dán hoặc chọn mã nguồn bằng **Java, C, C++, Python**, thực thi từng bước và trực quan hóa trực tiếp: dòng code đang chạy, giá trị biến cục bộ, mảng (dạng cột/ô với hoạt ảnh hoán đổi, so sánh, con trỏ chỉ số, vùng tìm kiếm, vùng đã sắp xếp), bảng quy hoạch động 2D kèm mũi tên phụ thuộc, ngăn xếp/hàng đợi, cây gọi hàm đệ quy, call stack, đồ thị BFS/DFS, danh sách liên kết, cây nhị phân và đầu ra chuẩn (`stdout`).

## Tính năng chính

- **Hỗ trợ 4 ngôn ngữ lập trình**: Java (JDI), C và C++ (GDB Python API), Python (`sys.settrace`).
- **52 ví dụ thuật toán dựng sẵn** (13 ví dụ cho mỗi ngôn ngữ):
  - Sắp xếp: Bubble Sort, Selection Sort, Insertion Sort, Quick Sort.
  - Tìm kiếm: Binary Search.
  - Đệ quy & Quay lui: Giai thừa, Fibonacci đệ quy, N-Queens.
  - Quy hoạch động: Dãy con chung dài nhất (LCS).
  - Đồ thị: BFS và DFS trên ma trận kề.
  - Cấu trúc dữ liệu động: Đảo ngược danh sách liên kết, Duyệt cây nhị phân (Inorder).
- **Trực quan hóa & Hoạt ảnh mượt mà** (`framer-motion` + SVG + `d3-force`):
  - **Mảng 1D**: cột/ô bay vòng cung khi hoán đổi (hỗ trợ cả tua tiến và tua ngược), nảy sáng khi gán, viền vàng kèm ký hiệu so sánh (`<`, `>`, `==`, ...), mũi tên con trỏ trượt mượt (`i`, `j`, `lo`, `hi`, `mid`, ...), tô nền vùng `[lo, hi]`, tô xanh dần vùng đã sắp xếp.
  - **Mảng 2D / Bảng DP**: tô sáng ô mới ghi, tự gắn nhãn chuỗi cho bài LCS, vẽ mũi tên phụ thuộc từ các ô nguồn vừa đọc sang ô đích đang tính.
  - **Cây đệ quy & Call Stack**: cây gọi hàm mọc dần theo `callId/parentCallId`, làm sáng nút đang chạy và hiển thị giá trị trả về trên từng nhánh; call stack trượt vào/ra theo từng lời gọi.
  - **Đồ thị (GraphView)**: bố cục ổn định bằng `d3-force`, đổi màu đỉnh theo `visited`, hiển thị khoảng cách `dist`, làm sáng cạnh đang duyệt và tô đậm cây duyệt theo `parent`.
  - **Danh sách liên kết & Cây nhị phân (LinkedStructureView)**: dựng từ `heap` và `ref`, mũi tên uốn cong đổi hướng trực quan khi đảo danh sách liên kết.
  - **Ngăn xếp / Hàng đợi (StackQueueView)**: phần tử trượt vào/ra đúng đầu hoặc đỉnh.
- **Điều khiển linh hoạt**: phát/tạm dừng, tua từng bước, thanh trượt, tốc độ `0.25x` – `4x`, phím tắt `←` / `→` / `Space` / `Ctrl+Enter`, chọn dạng hiển thị riêng cho từng biến, bật/tắt hiệu ứng và chế độ **Bước chính** (bỏ qua bước không đổi dữ liệu).

## Ảnh chụp màn hình

### Sắp xếp nổi bọt (Java – Hoạt ảnh so sánh, con trỏ chỉ số & vùng đã sắp xếp)
![Bubble Sort](docs/screenshots/bubble-sort.png)

### Cây đệ quy & Call Stack (Python – Fibonacci đệ quy)
![Recursion Tree](docs/screenshots/recursion-tree.png)

### Duyệt đồ thị BFS (C++ – `d3-force`, cây duyệt `parent` & mảng trạng thái)
![BFS Graph](docs/screenshots/bfs-graph.png)

### Bảng quy hoạch động 2D (Python – LCS)
![LCS DP](docs/screenshots/lcs-dp.png)

### Đảo ngược danh sách liên kết (Java – `heap` & mũi tên đổi hướng)
![Reverse Linked List](docs/screenshots/linked-list.png)

## Yêu cầu môi trường & Cài đặt từ máy trắng (Ubuntu 24.04)

Dự án **không sử dụng Docker** và **không cần cơ sở dữ liệu**. Cài đặt các công cụ sau:

```bash
# 1. Cài JDK 21 (bao gồm javac và module jdk.jdi), GCC/G++, GDB và Python 3
sudo apt update
sudo apt install -y openjdk-21-jdk gcc g++ gdb python3

# 2. Cài Node.js 22 LTS (npm đi kèm)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

Kiểm tra nhanh phiên bản:

```bash
java -version    # OpenJDK 21+
javac -version   # javac 21+
gcc --version    # gcc 13+
g++ --version    # g++ 13+
gdb --version    # GNU gdb 15+ (có hỗ trợ Python)
python3 --version # Python 3.10+
node -v && npm -v # Node 22+
```

> Maven không cần cài riêng vì dự án dùng Maven Wrapper (`./mvnw`) có sẵn trong `backend/project1`.

## Cách chạy ứng dụng

### 1. Khởi chạy Backend (Spring Boot `:8080`, bind `127.0.0.1`)

```bash
cd backend/project1
./mvnw spring-boot:run
```

Backend sẽ lắng nghe tại `http://127.0.0.1:8080`.

### 2. Khởi chạy Frontend (React + Vite + MUI `:5173`)

Mở một terminal khác:

```bash
cd frontend/algo-visualizer
npm install
npm run dev
```

Mở trình duyệt và truy cập: **`http://127.0.0.1:5173`**

Vite đã cấu hình sẵn proxy `/api` → `http://127.0.0.1:8080`, không phát sinh lỗi CORS.

## Kiến trúc hệ thống

```text
React + Vite + MUI (:5173) --(/api proxy)--> Spring Boot (:8080, 127.0.0.1)
                                             TraceController -> TracerRegistry -> LanguageTracer
                                               ├── JavaTracer   (javac -g + JDI LaunchingConnector)
                                               ├── GdbTracer    (gcc/g++ -g -O0 + gdb_tracer.py) [C, C++]
                                               └── PythonTracer (python3 -I + py_tracer.py)
                                             ProcessRunner (thư mục tạm, prlimit, timeout, cắt output)
```

### API chính

- `GET /api/languages`: trả về danh sách ngôn ngữ hỗ trợ `["java","c","cpp","python"]`.
- `GET /api/examples?language=<lang>`: trả về danh sách ví dụ mẫu từ `src/main/resources/examples/`.
- `POST /api/trace`: nhận `{ "language", "code", "stdin" }` và trả về chuỗi bước thực thi chuẩn:

```json
{
  "language": "java",
  "steps": [
    {
      "line": 7,
      "event": "step",
      "callId": 1,
      "parentCallId": null,
      "stack": [
        {
          "function": "main",
          "line": 7,
          "callId": 1,
          "locals": {
            "i": { "type": "int", "value": 0 },
            "arr": { "type": "array", "elements": [{ "type": "int", "value": 34 }] }
          }
        }
      ],
      "heap": {},
      "stdout": ""
    }
  ],
  "stdout": "...",
  "error": null,
  "truncated": false
}
```

## Giới hạn an toàn & Phạm vi sử dụng

Các giới hạn được cấu hình trong `backend/project1/src/main/resources/application.properties`:

| Thông số | Giá trị mặc định | Mô tả |
|---|---|---|
| `server.address` | `127.0.0.1` | Chỉ lắng nghe cục bộ, không mở ra mạng ngoài |
| `tracer.max-steps` | `5000` | Tối đa 5.000 bước; vượt ngưỡng đặt `truncated: true` |
| `tracer.timeout-ms` | `5000` | Thời gian tối đa mỗi lần chạy (5 giây), thu hồi cả cây tiến trình |
| `tracer.max-memory-bytes` | `268435456` (256 MB) | Giới hạn RAM cho Python (`prlimit --as`); JVM con dùng `-Xmx128m` |
| `tracer.max-output-bytes` | `65536` (64 KB) | Cắt bớt `stdout`/`stderr` nếu vượt ngưỡng |
| `tracer.max-code-length` | `20480` (20 KB) | Giới hạn độ dài mã nguồn đầu vào qua `@Valid` |

> **Lưu ý an toàn:** Vì ứng dụng không sử dụng Docker, mã nguồn người dùng được thực thi dưới quyền user hiện tại và giảm thiểu rủi ro bằng thư mục tạm tự dọn, `prlimit`, timeout và chỉ bind `127.0.0.1`. Chỉ sử dụng cho môi trường học tập / demo cục bộ, không triển khai trực tiếp lên Internet công cộng.

## Kiểm thử

### Backend (JUnit 5)

```bash
cd backend/project1
./mvnw test
```

Kiểm thử nhanh qua `curl` khi backend đang chạy:

```bash
curl -X POST http://127.0.0.1:8080/api/trace \
  -H 'Content-Type: application/json' \
  -d '{"language":"python","code":"a=[3,1,2]\na.sort()\nprint(a)"}'
```

### Frontend (Vitest & Build production)

```bash
cd frontend/algo-visualizer
npm test
npm run build
```

## Ghi chú thiết kế

- **Giới hạn bộ nhớ ảo (`prlimit --as`) cho JVM và GDB:** Trên Linux x86_64, JVM OpenJDK 21 dự trữ vùng nhớ ảo cho CodeCache/Metaspace lớn hơn 256 MB (ngay cả khi giới hạn heap `-Xmx128m`), và tiến trình GDB tích hợp Python cũng cần không gian địa chỉ ảo lớn hơn 256 MB khi nạp thư viện chia sẻ và symbol debug. Do đó:
  - `PythonTracer` áp dụng trực tiếp `prlimit --as=268435456` (256 MB).
  - `JavaTracer` giới hạn JVM con bằng `-Xmx128m -XX:MaxMetaspaceSize=64m` kết hợp watchdog timeout 5 giây và thu hồi toàn bộ cây tiến trình.
  - `GdbTracer` cấu hình `tracer.gdb-memory-bytes=1073741824` (1 GB) cho tiến trình GDB kết hợp `prlimit --cpu=5 --fsize=10485760` và timeout 5 giây.
- **Giới hạn tiến trình (`--nproc`):** Vì `RLIMIT_NPROC` trên Linux tính theo tổng số luồng/tiến trình của toàn bộ UID hiện tại (bao gồm trình duyệt, IDE, dịch vụ nền), giá trị `tracer.max-processes` mặc định để `0` (không ghi đè) để tránh lỗi `Resource temporarily unavailable` trên máy cá nhân, đồng thời vẫn cho phép cấu hình khi cần.
- **Định danh frame C/C++ trong GDB:** `GdbTracer` biên dịch thêm cờ `-fno-omit-frame-pointer` để dùng địa chỉ thanh ghi `rbp` kết hợp tên hàm làm khóa bất biến cho mỗi lời gọi đệ quy (`callId/parentCallId`), giúp dựng chính xác cây đệ quy cho C/C++.
- **Phạm vi dữ liệu C/C++ và Java:** Theo kế hoạch, Java hỗ trợ một tệp nguồn đơn với một lớp chứa `main`; ở C/C++, mảng cấp phát động (`malloc`/`new[]`) hiển thị địa chỉ con trỏ, còn mảng tĩnh và STL (`std::vector`, `std::queue`, `std::stack`, `std::string`) hiển thị đầy đủ giá trị phần tử.
