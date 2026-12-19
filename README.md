# Khớp 2D · BonebaseAI

Ghép mảnh ảnh 2D vào bộ xương có sẵn động tác. Thay đầu, áo hoặc kiếm một lần để dùng cho cả bộ chuyển động.

[**Tải bản 1.1 kèm mẫu (.zip)**](https://github.com/SlaMakeGameNoCode/BonebaseAI/raw/refs/heads/main/downloads/Khop2D-1.1.zip) · [Chỉ tải ứng dụng](https://github.com/SlaMakeGameNoCode/BonebaseAI/raw/refs/heads/main/Khop2D.html) · [Bộ xương có hai động tác](samples/Wave-Kick.glb) · [Bài đá chân BVH](samples/Kick.bvh)

## Mở trên Windows

Giải nén gói tải về rồi bấm đúp **Khop2D.html** để mở trong Chrome hoặc Edge. Ứng dụng chạy tại chỗ, không cần máy chủ hay tài khoản. Giao diện được thiết kế cho máy tính có chuột.

![Giao diện Khớp 2D](docs/images/editor.png)

## Thử trong một phút

1. Bấm **Chạy**, sau đó **Chém**. Chọn **Vũ khí phải → Mẫu** và thay kiếm bằng rìu. Chuyển qua lại giữa hai động tác để xem rìu bám tay.
2. Chọn **Đầu → Vẽ**. Thêm một dấu lên mũ. Hình bên phải cập nhật lúc động tác đang chạy. Bấm **Dùng hình này**.
3. Chọn **Nhập động tác** rồi mở **Wave-Kick.glb** trong thư mục mẫu. Đánh dấu **Nhập cả 2 động tác** để thêm vẫy tay và đá chân.
4. Thả **samples/Guardian.parts.zip** vào ứng dụng, xem thử rồi bấm **Gắn bộ ảnh**. Chuyển động của Cáo Lửa giờ được áp dụng cho Vệ Binh. Bấm **Ctrl + Z** để quay lại.
5. **Lưu** để tải dự án .khop. Lần sau bấm **Mở** để khôi phục ảnh, điểm gắn và chuyển động.
6. Chọn **Xuất ảnh** để lấy PNG, GIF, tệp Aseprite theo lớp hoặc ZIP gồm ảnh ghép và dữ liệu cho game.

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

- Phần nhập chuyển động đọc xương người hai chân trong GLB 2.0, glTF kèm BIN và BVH. Cần có động tác. Có thể sửa lại bảng khớp nếu tên xương lạ. Nếu có FBX, có thể dùng Blender xuất GLB kèm Animation.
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
python -X utf8 tests/art-review.py
python -X utf8 tests/interaction.py Khop2D.html
python -X utf8 tests/reassembly.py Khop2D.html
python -X utf8 tests/paint.py Khop2D.html
python -X utf8 tests/formats.py
python -X utf8 tools/package.py 1.1
python -X utf8 tests/release.py build/Khop2D-1.1.zip
```

Phép kiểm cuối giải nén gói vào thư mục tạm, ngắt kết nối mạng của phiên thử rồi chạy lại trên cả Chrome và Edge. Để ghi thao tác trong cửa sổ thử, dùng `python -X utf8 tools/record.py build/Khop2D-1.1/Khop2D.html` với FFmpeg và FFprobe có trong PATH. Video được lưu tại `checks/recording/Khop2D-demo.mp4`.

## Tài liệu định dạng

Bộ đọc khung xương dựa trên [đặc tả glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) và [mô tả BVH](https://research.cs.wisc.edu/graphics/Courses/cs-838-1999/Jeff/BVH.html). Bộ xuất lớp sử dụng [đặc tả tệp Aseprite](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md).

Khớp 2D là công cụ độc lập. Mã, các mảnh nhân vật và chuyển động mẫu trong kho được xây dựng riêng. Cảm hứng về quy trình đến từ [Bonebase của IceMaan](https://icemaan.itch.io/bonebase).
