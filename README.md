# Khớp 2D · BonebaseAI

Ghép mảnh ảnh 2D vào bộ xương có sẵn động tác. Thay đầu, áo hoặc kiếm một lần để dùng cho cả bộ chuyển động.

[**Tải bản 1.2 kèm mẫu (.zip)**](https://github.com/SlaMakeGameNoCode/BonebaseAI/raw/refs/heads/main/downloads/Khop2D-1.2.zip) · [Chỉ tải ứng dụng](https://github.com/SlaMakeGameNoCode/BonebaseAI/raw/refs/heads/main/Khop2D.html) · [Chuyển động chạy](samples/Run.glb) · [Vẫy tay và đá chân](samples/Wave-Kick.glb)

## Mở trên Windows

Giải nén gói tải về rồi bấm đúp **Khop2D.html** để mở trong Chrome hoặc Edge. Ứng dụng chạy tại chỗ, không cần máy chủ hay tài khoản. Giao diện được thiết kế cho máy tính có chuột.

![Giao diện Khớp 2D](docs/images/editor.png)

## Thử trong một phút

1. Bấm **Mở** và chọn **samples/Salute.khop**. Cáo Lửa nâng kiếm chào trong 24 khung.
2. Mở **Bảng vẽ** bằng phím **B**. Thử đổi màu khăn và vẽ một dấu trên mũ. Bên phải hiện ngay nhân vật đang chuyển động. Bấm **Dùng bộ hình**.
3. Bấm **Mốc xương** hoặc phím **K**. Kéo hình thoi ở khung 9 của hàng **Bắp tay phải** sang khung 11. Nhấn **Space** để xem nhịp nâng kiếm mới. Bấm **Áp dụng**.
4. Thả **samples/Guardian.parts.zip** vào cửa sổ và chọn **Gắn bộ ảnh**. Vệ Binh dùng cả động tác vừa chỉnh. **Ctrl + Z** quay về Cáo Lửa.
5. Nhấn **Ctrl + S** để tải dự án .khop về máy. Chọn **Xuất ảnh** để lấy PNG, GIF hoặc ZIP chứa ảnh ghép và dữ liệu cho game.

## Bảng vẽ

![Tất cả mảnh nhân vật trên một bảng có xem trước chuyển động](docs/images/sheet.png)

- Bấm **B** để vẽ, **E** để tẩy, **G** để tô vùng, **I** để hút màu. Giữ **Alt** để lấy màu tạm thời. Chuột phải để tẩy. Lăn chuột để phóng và dùng chuột giữa để di chuyển.
- Đường viền xanh đánh dấu ô vừa chọn. Một nét không đi sang ô bên cạnh. Dấu cam chỉ mảnh đã sửa. Nút **Mốc** hiện điểm gắn và hướng xương.
- **Tải PNG** tạo một bảng ảnh không có lưới hay nhãn. **Nạp PNG** đọc bảng có cùng kích thước, thứ tự mảnh và vị trí ô. Thử hai bảng **Fox-sheet.png** và **Guardian-sheet.png** trong thư mục samples. Muốn mang cả các điểm gắn riêng và phụ kiện sang dự án khác, dùng **Bộ ảnh gốc**.

## Mốc xương

![Dự án Chào kiếm với các mốc đã đặt trên sáu hàng xương](docs/images/keys.png)

- Mỗi hàng điều khiển một phần cơ thể. Mỗi cột là một khung. Nháy đúp ô trống để ghi tư thế hiện tại hoặc chọn ô và kéo chấm xanh trên nhân vật. **Gốc · Di chuyển** dịch cả người. Xoay bắp tay sẽ đưa cẳng tay, bàn tay và vũ khí đi theo.
- **Đều** chia đều góc xoay giữa hai mốc. **Êm dần** giảm tốc ở hai đầu. **Giữ nguyên** chờ đến mốc sau mới đổi. **Đổi ngay** chuyển ngay sau mốc hiện tại. Nếu không có mốc ở đầu hoặc cuối, xương về tư thế gốc tại đó. Bật **Nối cuối với đầu** để khép vòng.
- Kéo mốc sang ô trống để dời. Giữ **Ctrl** khi kéo để nhân bản. Dùng **Ctrl + C** để chép và **Ctrl + V** để dán. Nhấn **Delete** hoặc nháy chuột phải để xóa mốc. **Ctrl + Z** và **Ctrl + Y** dùng trong cả hai bảng.
- Dấu **+** cạnh **Nhập động tác** dùng tư thế đang xem làm điểm bắt đầu cho động tác mới. Bản gốc được giữ lại. Các mốc tính theo góc nhìn lúc bắt đầu chỉnh. Đổi góc máy về sau vẫn giữ hướng chuyển động đã tạo.
- Dự án 1.1 mở được trong 1.2. Dự án đã lưu mốc xương hoặc động tác tự tạo cần bản 1.2 trở lên. Nút **Áp dụng** sửa dự án trong bộ nhớ. Nút **Lưu** tải tệp về máy.

## Lắp hình riêng

- Bấm tên bộ hình ở cột trái rồi chọn **Xương trống**. Kéo một PNG nền trong suốt vào tên bộ phận hoặc vị trí trên xương. Chọn **Gắn ảnh 2D** để ghép hàng loạt.
- Đặt **A** tại khớp gốc, **B** ở đầu còn lại. Với cẳng tay, A là khuỷu và B là cổ tay. Với kiếm, A ở cán và B hướng tới mũi.
- Dùng **Co theo xương** cho tay chân, **Giữ độ dài** cho vũ khí. Với mũ hoặc dấu hiệu luôn hướng lên, thử **Luôn thẳng**. Bấm **+** để gắn thêm phụ kiện.
- **Căn khung** tìm một kích thước và điểm đặt chung cho tất cả động tác. Chỉnh tỷ lệ nhân vật ở **Bộ xương**. **Kéo khớp** chỉ sửa khung đang chọn.
- Với ảnh rời, giữ nguyên tên và kích thước khi vẽ lại rồi nạp nhiều mảnh cùng lúc. Ứng dụng giữ mốc nối của ảnh cũ hoặc lấy mốc của mẫu cùng cỡ. Với hình khác tỷ lệ, kiểm tra mốc A và B sau khi gắn.
- Với cả nhân vật, dùng **Xuất ảnh → Bộ ảnh gốc** để lấy tệp .parts.zip. Có thể giải nén và vẽ lại PNG bằng công cụ khác. Chọn **Gắn ảnh 2D** rồi chọn tất cả PNG cùng **parts.json** để giữ mốc riêng, phụ kiện và thứ tự lớp. Bạn cũng có thể nén lại cả thư mục rồi thả tệp ZIP vào ứng dụng.
- Bộ ảnh thay toàn bộ hình trên xương hiện tại. Tỷ lệ xương và động tác thuộc dự án đích. Khi cần khôi phục cả xương và động tác cũ, hãy mở tệp .khop.

| Mảnh | Tên PNG gợi ý |
| --- | --- |
| Đầu, thân, thắt lưng, khăn | head, chest, belt, scarf |
| Bắp tay, cẳng tay, bàn tay | upperR, lowerR, palmR |
| Đùi, cẳng chân, bàn chân | thighR, legR, footR |
| Vũ khí tay phải | weaponR |

R là bên phải của nhân vật. Đổi R thành L cho bên trái. Hình có thể là PNG, WebP hoặc JPG. PNG trong suốt phù hợp nhất với ảnh pixel.

## Dữ liệu và giới hạn

- Phần nhập chuyển động đọc xương người hai chân trong GLB 2.0, glTF kèm BIN và BVH. Cần có động tác. Thử **samples/Run.glb**, đặt 10 khung rồi bấm số độ để chuyển sang 90°. Kéo ngang trên khung xem trước để đổi góc chung. Có thể sửa lại bảng khớp nếu tên xương lạ. Nếu có FBX, có thể dùng Blender xuất GLB kèm Animation.
- Tệp ảnh nguyên nhân vật cần tách thành từng mảnh trước. Hình 2D phẳng không tự sinh các chi tiết khuất ở góc nhìn mới.
- Dự án có tối đa 100 mảnh và 70 động tác. Một động tác có 2–240 khung. Khung hình vuông từ 32 đến 512 px. Khi xuất bộ lớn, ứng dụng có thể yêu cầu tách theo động tác để hạn chế bộ nhớ.
- GIF dùng tối đa 255 màu và trong suốt một mức. Chọn PNG khi cần giữ nguyên màu và độ trong suốt.
- ZIP cho game có PNG nền trong và JSON liệt kê vị trí ô, thời lượng theo mili giây, nhãn động tác và tọa độ các khớp theo từng khung. Gốc tọa độ nằm ở góc trên trái của ô. Đặt bộ lọc của game về Nearest để giữ nét pixel.
- Giữ tệp .khop khi cần chỉnh tiếp. Tệp .aseprite đã chuyển động tác thành ảnh trên từng lớp.

## Dựng lại từ mã nguồn

Sử dụng Node.js phiên bản 22 trở lên. Bản chạy không dùng thư viện hay tài nguyên nạp từ mạng. Các phép kiểm trình duyệt dùng Python, Playwright, Chrome và Pillow. Phép kiểm Aseprite dùng biến môi trường ASEPRITE_EXE hoặc tìm bản cài thông thường.

```sh
node tools/samples.mjs
node tools/build.mjs .
node tests/motion.mjs
node tests/tracks.mjs
python -X utf8 tests/art-review.py
python -X utf8 tests/interaction.py Khop2D.html
python -X utf8 tests/reassembly.py Khop2D.html
python -X utf8 tests/paint.py Khop2D.html
python -X utf8 tests/studios.py Khop2D.html
python -X utf8 tests/compatibility.py Khop2D.html
python -X utf8 tests/formats.py
python -X utf8 tools/example.py Khop2D.html
python -X utf8 tools/package.py 1.2
python -X utf8 tests/release.py build/Khop2D-1.2.zip
```

Phép kiểm cuối giải nén gói vào thư mục tạm, ngắt kết nối mạng của phiên thử rồi chạy lại trên cả Chrome và Edge. Để ghi hướng dẫn hai bảng mới trong cửa sổ thử, dùng `python -X utf8 tools/record.py build/Khop2D-1.2/Khop2D.html --studios` với FFmpeg và FFprobe có trong PATH. Video được lưu tại `checks/recording/Khop2D-studios.mp4`.

## Tài liệu định dạng

Bộ đọc khung xương dựa trên [đặc tả glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) và [mô tả BVH](https://research.cs.wisc.edu/graphics/Courses/cs-838-1999/Jeff/BVH.html). Bộ xuất lớp sử dụng [đặc tả tệp Aseprite](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md).

Khớp 2D là công cụ độc lập. Mã, các mảnh nhân vật và chuyển động mẫu trong kho được xây dựng riêng. Cảm hứng về quy trình đến từ [Bonebase của IceMaan](https://icemaan.itch.io/bonebase).
