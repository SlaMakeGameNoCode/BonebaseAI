# Khớp 2D · BonebaseAI

Ghép mảnh ảnh 2D vào bộ xương có sẵn động tác. Thay đầu, áo hoặc kiếm một lần để dùng cho cả bộ chuyển động.

[**Tải bản 1.4 kèm mẫu (.zip)**](https://github.com/SlaMakeGameNoCode/BonebaseAI/raw/refs/heads/main/downloads/Khop2D-1.4.zip) · [Chỉ tải ứng dụng](https://github.com/SlaMakeGameNoCode/BonebaseAI/raw/refs/heads/main/Khop2D.html) · [Chuyển động chạy](samples/Run.glb) · [Vẫy tay và đá chân](samples/Wave-Kick.glb)

## Mở trên Windows

Giải nén gói tải về rồi bấm đúp **Khop2D.html** để mở trong Chrome hoặc Edge. Ứng dụng chạy tại chỗ, không cần máy chủ hay tài khoản. Giao diện được thiết kế cho máy tính có chuột.

![Giao diện Khớp 2D](docs/images/editor.png)

## Ghim chân (IK)

IK giúp bạn đặt bàn chân và để ứng dụng tự tính cách gập đầu gối. Mở một trong ba dự án mẫu bằng nút **Mở**, sau đó nhấn **I**. Vòng **P** là chân phải và vòng **T** là chân trái.

![Tạo bước đi bằng các đoạn ghim chân](docs/images/contacts.png)

- **Plant.khop** giữ cả hai bàn chân trong 24 khung. Bấm **Mốc xương**, chọn khung 12 ở hàng **Gốc · Di chuyển** và kéo hông xuống. Chuyển về **Ghim chân** để xem số pixel lệch.
- **Step.khop** tạo một bước từ tư thế đứng. Một chân trụ trong 24 khung, chân kia bước tới rồi trở về. Nhấn khung 7 và tăng **Nhấc** để thay đổi đường đi giữa hai vị trí.
- **Run-IK.khop** dùng chuyển động 3D từ tệp mẫu tự tạo **Run.glb**. Chân phải được ghim từ khung 3 đến 5 và chân trái từ khung 8 đến 10.

Để sửa chuyển động nhập, bấm **Ghim chân**, chọn chân rồi bấm **Tìm chạm đất**. Nút này chỉ gợi ý một đoạn gần mặt đất. Bạn cũng có thể kéo chọn một khoảng trên hàng thời gian hoặc nhập khung **Từ** và **đến**. Bấm **Ghim** để giữ vị trí ở khung đang xem. Kéo vòng tròn để đổi đích, chỉnh X, Y, Z để đổi vị trí trong không gian hoặc bấm **Chân phẳng** để đặt mũi chân ngang cổ chân. **Cả bài** chọn toàn bộ thời gian. **Ghim đôi** giữ cả hai chân trong đoạn vừa chọn.

Để tạo bước không cần tệp 3D, dừng ở tư thế mong muốn, bấm **+** cạnh **Nhập động tác**, đặt thời lượng rồi chọn **Đặt mốc xương → Ghim chân**. Ghim chân trụ cả bài. Đặt hai đoạn cho chân bước và bật **Nối bước tới ghim sau** ở đoạn đầu. Dải màu liền là lúc giữ chân, nét đứt là lúc chuyển bước. Bấm **Áp dụng** hoặc **Tạo động tác**, sau đó **Ctrl + S** để lưu.

Mỗi ghim giữ cả cổ chân và mũi chân theo tọa độ nhân vật. Hông có thể di chuyển để chân với tới đích. Nếu hai đích quá xa, ứng dụng giữ chiều dài chân và báo độ lệch. Kéo các đích gần lại hoặc điều chỉnh độ cao. Với nhân vật chạy tại chỗ, chỉ ghim đoạn thực sự cần đứng yên. Chuyển động của nhân vật do game điều khiển nằm ngoài tệp xuất.

## Tạo xương và thử nhân vật bốn chân

Mở **samples/Fox.khop** để xem cáo đi, chạy, đứng, vồ và nhảy. Bấm **I** để chỉnh bốn hàng chân trước và chân sau. **Ghim đôi** tác động lên cặp trước hoặc cặp sau tùy hàng đang chọn. Tệp mẫu có hai cặp chân chéo được ghim trong các đoạn ngắn. Muốn lắp ảnh thú khác, bấm tên bộ hình rồi chọn **Xương trống** để giữ bộ xương bốn chân cùng các chuyển động và ghim.

![Bốn chân có hàng ghim riêng và các vòng điều khiển](docs/images/fox-contacts.png)

Nhấn **R** để mở **Tạo xương**. Nút **Mẫu bốn chân** mở một dự án mới sau khi bạn xác nhận. Có thể quay lại dự án trước bằng **Ctrl + Z**. Lưu dự án trước khi đóng cửa sổ.

- **Tóc** và **Đuôi** có sẵn hình và lò xo. **Xương mới** dành cho mảnh bạn tự vẽ hoặc nhập.
- Chọn **Xương cha**. Thanh **Nối tại** đặt điểm gắn dọc theo xương cha. Kéo **A** để dời điểm gắn, kéo **B** để chỉnh hướng và độ dài. Có thể nối thêm xương con để tạo đuôi nhiều đốt.
- Bấm **Áp dụng** để dùng trên mọi động tác. Bấm **K** và chọn hàng xương vừa tạo để thêm mốc xoay riêng cho động tác hiện tại.
- Khi gỡ xương, ảnh trên xương đó chuyển về xương cha và các mốc của nó bị gỡ. Nếu còn xương con, hãy chuyển chúng sang xương cha khác trước.

## Tóc, khăn và ảnh theo hướng

Mở **samples/Ponytail.khop**. Đây là động tác bước của **Step.khop** có thêm tóc buộc, khăn và ba ảnh đầu. Chọn tóc hoặc khăn, bấm **Lò xo** để xem chuyển động gốc bên trái và kết quả bên phải. **Độ cứng** điều khiển tốc độ tóc trở về tư thế gốc. **Hãm rung** làm tóc dừng sớm hơn. **Gió** tạo dao động ngay cả khi nhân vật đứng yên. Tắt **Chuyển động lặp** nếu động tác chỉ phát một lần.

![Gắn thêm tóc vào đầu và điều chỉnh độ dài](docs/images/extension.png)

Chọn một mảnh, mở **Ảnh theo hướng**, nạp ảnh trước rồi thêm ảnh nghiêng hoặc sau. Bấm từng ảnh để chuyển góc rồi **Áp dụng**. Mỗi ảnh có mốc A, B và nội dung vẽ riêng. Dùng **Thử 3 ảnh mẫu** trên phần đầu để xem ngay cách hoạt động.

| Ảnh đã có | Cách chọn theo góc lệch so với chính diện |
| --- | --- |
| Chỉ ảnh trước | Dùng cho mọi góc |
| Trước và nghiêng | Ảnh nghiêng từ 45° |
| Trước và sau | Ảnh sau từ 90° |
| Đủ ba ảnh | Ảnh nghiêng từ 45° đến dưới 135°, ảnh sau từ 135° |

Góc tính cả góc riêng của động tác. Hai bên dùng chung ảnh nghiêng lật theo hướng nhìn. **Bảng vẽ** sửa ảnh đang hiện ở góc hiện tại. Dùng tệp dự án hoặc bộ ảnh gốc để giữ đủ các hướng.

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
- Dự án từ bản 1.1 đến 1.3 mở được trong 1.4. Các tính năng xương bổ sung, mẫu bốn chân, lò xo và ảnh theo hướng cần bản 1.4. Dự án có mốc xương cần bản 1.2 trở lên. Dự án có ghim chân cần bản 1.3 trở lên. Nút **Áp dụng** sửa dự án trong bộ nhớ. Nút **Lưu** tải tệp về máy.

## Lắp hình riêng

- Bấm tên bộ hình ở cột trái rồi chọn **Xương trống**. Kéo một PNG nền trong suốt vào tên bộ phận hoặc vị trí trên xương. Chọn **Gắn ảnh 2D** để ghép hàng loạt.
- Đặt **A** tại khớp gốc, **B** ở đầu còn lại. Với cẳng tay, A là khuỷu và B là cổ tay. Với kiếm, A ở cán và B hướng tới mũi.
- Dùng **Co theo xương** cho tay chân, **Giữ độ dài** cho vũ khí. Với mũ hoặc dấu hiệu luôn hướng lên, thử **Luôn thẳng**. Bấm **+** để gắn thêm phụ kiện.
- **Căn khung** tìm một kích thước và điểm đặt chung cho tất cả động tác. Chỉnh tỷ lệ nhân vật ở **Bộ xương**. **Kéo khớp** chỉ sửa khung đang chọn.
- Với ảnh rời, giữ nguyên tên và kích thước khi vẽ lại rồi nạp nhiều mảnh cùng lúc. Ứng dụng giữ mốc nối của ảnh cũ hoặc lấy mốc của mẫu cùng cỡ. Với hình khác tỷ lệ, kiểm tra mốc A và B sau khi gắn.
- Với cả nhân vật, dùng **Xuất ảnh → Bộ ảnh gốc** để lấy tệp .parts.zip. Có thể giải nén và vẽ lại PNG bằng công cụ khác. Chọn **Gắn ảnh 2D** rồi chọn tất cả PNG cùng **parts.json** để giữ mốc riêng, phụ kiện và thứ tự lớp. Bạn cũng có thể nén lại cả thư mục rồi thả tệp ZIP vào ứng dụng.
- Bộ ảnh dùng cho cùng loại khung người hoặc bốn chân. Bộ ảnh thay toàn bộ hình, thêm xương còn thiếu và giữ thiết lập của xương đã có. Tỷ lệ, động tác và ghim chân thuộc dự án đích. Khi cần khôi phục cả xương và động tác cũ, hãy mở tệp .khop.

| Mảnh | Tên PNG gợi ý |
| --- | --- |
| Đầu, thân, thắt lưng, khăn | head, chest, belt, scarf |
| Bắp tay, cẳng tay, bàn tay | upperR, lowerR, palmR |
| Đùi, cẳng chân, bàn chân | thighR, legR, footR |
| Vũ khí tay phải | weaponR |

R là bên phải của nhân vật. Đổi R thành L cho bên trái. Hình có thể là PNG, WebP hoặc JPG. PNG trong suốt phù hợp nhất với ảnh pixel.

## Dữ liệu và giới hạn

- Phần nhập chuyển động đọc xương người hai chân trong GLB 2.0, glTF kèm BIN và BVH. Cần có động tác. Thử **samples/Run.glb**, đặt 10 khung rồi bấm số độ để chuyển sang 90°. Kéo ngang trên khung xem trước để đổi góc chung. Có thể sửa lại bảng khớp nếu tên xương lạ. Nếu có FBX, có thể dùng Blender xuất GLB kèm Animation.
- Mẫu bốn chân có chuyển động riêng. Bạn có thể chỉnh bằng mốc xương, ghim chân và tạo động tác mới từ một tư thế. Phần nhập GLB, glTF và BVH hiện dành cho khung người.
- Tệp ảnh nguyên nhân vật cần tách thành từng mảnh trước. Hình 2D phẳng không tự sinh các chi tiết khuất ở góc nhìn mới.
- Dự án có tối đa 64 xương bổ sung, 100 mảnh và 70 động tác. Một động tác có 2–240 khung. Khung hình vuông từ 32 đến 512 px. Khi xuất bộ lớn, ứng dụng có thể yêu cầu tách theo động tác để hạn chế bộ nhớ.
- GIF dùng tối đa 255 màu và trong suốt một mức. Chọn PNG khi cần giữ nguyên màu và độ trong suốt.
- ZIP cho game có PNG nền trong và JSON liệt kê vị trí ô, thời lượng theo mili giây, nhãn động tác và tọa độ các khớp theo từng khung. Mục `khop.bones` liệt kê xương bổ sung, xương cha và tên các điểm đầu, cuối trong `khop.joints`. Gốc tọa độ nằm ở góc trên trái của ô. Đặt bộ lọc của game về Nearest để giữ nét pixel.
- Giữ tệp .khop khi cần chỉnh tiếp. Tệp .aseprite đã chuyển động tác thành ảnh trên từng lớp.

## Dựng lại từ mã nguồn

Sử dụng Node.js phiên bản 22 trở lên. Bản chạy không dùng thư viện hay tài nguyên nạp từ mạng. Các phép kiểm trình duyệt dùng Python, Playwright, Chrome và Pillow. Phép kiểm Aseprite dùng biến môi trường ASEPRITE_EXE hoặc tìm bản cài thông thường.

```sh
node tools/samples.mjs
node tools/build.mjs .
node tests/motion.mjs
node tests/tracks.mjs
node tests/contacts.mjs
node tests/rigs.mjs
python -X utf8 tests/art-review.py
python -X utf8 tests/interaction.py Khop2D.html
python -X utf8 tests/reassembly.py Khop2D.html
python -X utf8 tests/paint.py Khop2D.html
python -X utf8 tests/studios.py Khop2D.html
python -X utf8 tests/contacts.py Khop2D.html
python -X utf8 tests/rigs.py Khop2D.html
python -X utf8 tests/compatibility.py Khop2D.html
python -X utf8 tests/formats.py
python -X utf8 tools/example.py Khop2D.html
python -X utf8 tools/package.py 1.4
python -X utf8 tests/release.py build/Khop2D-1.4.zip
```

Phép kiểm cuối giải nén gói vào thư mục tạm, ngắt kết nối mạng của phiên thử rồi chạy lại trên cả Chrome và Edge. Để ghi hướng dẫn ghim chân trong cửa sổ thử, dùng `python -X utf8 tools/record.py build/Khop2D-1.4/Khop2D.html --ik` với FFmpeg và FFprobe có trong PATH. Video được lưu tại `checks/recording/Khop2D-IK.mp4`. Đổi `--ik` thành `--rigs` để ghi cách thêm tóc, xoay hướng và chỉnh chân cho cáo trong `checks/recording/Khop2D-rigs.mp4`.

## Tài liệu định dạng

Bộ đọc khung xương dựa trên [đặc tả glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) và [mô tả BVH](https://research.cs.wisc.edu/graphics/Courses/cs-838-1999/Jeff/BVH.html). Bộ xuất lớp sử dụng [đặc tả tệp Aseprite](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md).

Khớp 2D là công cụ độc lập. Mã, các mảnh nhân vật và chuyển động mẫu trong kho được xây dựng riêng. Cảm hứng về quy trình đến từ [Bonebase của IceMaan](https://icemaan.itch.io/bonebase).
