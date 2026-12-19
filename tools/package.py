"""Assemble a local, immutable copy for testing and a ZIP for offline use."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from hashlib import sha256
from io import BytesIO
import re, sys
ROOT=Path(__file__).resolve().parents[1]
version=sys.argv[1] if len(sys.argv)>1 else '1.4'
assert re.fullmatch(r'[\d.]+',version)
assert '<span class="version">v'+version+'</span>' in (ROOT/'Khop2D.html').read_text(encoding='utf-8')
out=ROOT/'build'/('Khop2D-'+version)
out.mkdir(parents=True,exist_ok=True)

def freeze(rel,data):
    f=out/rel
    f.parent.mkdir(parents=True,exist_ok=True)
    if f.exists() and f.read_bytes()!=data:
        raise ValueError('A frozen release already exists. Use a new version number.')
    if not f.exists():f.write_bytes(data)
    assert f.read_bytes()==data

for key in ['Khop2D.html','samples/Wave-Kick.glb','samples/Kick.bvh','samples/Run.glb']:
    freeze(key,(ROOT/key).read_bytes())
with ZipFile(ROOT/'checks'/'ui'/'parts.zip') as z:
    entries=[k for k in z.namelist() if re.fullmatch(r'[a-zA-Z]+\.png',k)]
    assert len(entries)==17
    for f in entries:freeze('samples/Parts/'+f,z.read(f))
    buf=BytesIO()
    with ZipFile(buf,'w') as kit:
        for name in sorted(entries+['parts.json']):
            kit.writestr(ZipInfo(name),z.read(name),compress_type=ZIP_DEFLATED)
    freeze('samples/Guardian.parts.zip',buf.getvalue())
freeze('samples/Five-motions.gif',(ROOT/'checks'/'formats'/'test.gif').read_bytes())
for name in ['Fox-sheet.png','Guardian-sheet.png','Salute.khop','Salute.gif']:
    freeze('samples/'+name,(ROOT/'checks'/'example'/name).read_bytes())
for name in ['Plant.khop','Plant.gif','Step.khop','Step.gif','Run-IK.khop']:
    freeze('samples/'+name,(ROOT/'checks'/'contacts-chrome'/name).read_bytes())
for name in ['Fox.khop','Fox.gif','Ponytail.khop','Ponytail.gif']:
    freeze('samples/'+name,(ROOT/'checks'/'rigs-chrome'/name).read_bytes())
freeze('Start.txt',('Khớp 2D '+version+'\r\n\r\n'
 'Giải nén cả gói. Bấm đúp Khop2D.html để mở trong Chrome hoặc Edge. Dùng được khi không có mạng.\r\n\r\n'
 'Thử ghim chân (IK)\r\n'
 'Bấm Mở rồi chọn một trong ba tệp trong thư mục samples.\r\n'
 '• Plant.khop giữ hai chân ở một chỗ trong khi hông hạ xuống.\r\n'
 '• Step.khop cho một chân bước tới rồi trở lại. Tạo từ tư thế đứng, không cần tệp 3D.\r\n'
 '• Run-IK.khop là động tác chạy từ Run.glb với hai khoảng ghim.\r\n'
 'Bấm I. Kéo trên hàng chân để chọn đoạn rồi bấm Ghim. Kéo vòng tròn P hoặc T để đặt bàn chân.\r\n'
 'Muốn tạo bước, bật Nối bước tới ghim sau ở đoạn đầu rồi đặt ghim mới ở khung sau. Nhấc điều chỉnh độ cao.\r\n'
 'Khi có cảnh báo quá tầm, kéo hai chân lại gần nhau. Bấm Áp dụng, sau đó Ctrl + S.\r\n'
 'Tệp có ghim chân cần Khớp 2D 1.3 trở lên.\r\n\r\n'
 'Thêm tóc, đuôi và hình theo hướng\r\n'
 '• Ponytail.khop dùng bước chân trên, có thêm tóc, khăn và ba ảnh đầu. Kéo Góc nhìn để xoay.\r\n'
 '• Fox.khop có bốn chân, đuôi mềm và 5 động tác. Nhấn I để chỉnh mỗi chân trên một hàng.\r\n'
 '• Nhấn R để tạo xương. Chọn Tóc, Đuôi hoặc Xương mới. Chọn xương cha, kéo A và B rồi Áp dụng.\r\n'
 '• Chọn mảnh vừa gắn để vẽ hoặc thay hình. Nhấn K để đặt mốc xoay. Nút Lò xo điều chỉnh độ trễ và gió.\r\n'
 '• Chọn mảnh rồi bấm Ảnh theo hướng. Nạp ảnh trước, thêm ảnh nghiêng hoặc sau. Mỗi ảnh có mốc A, B riêng.\r\n'
 '• Mẫu bốn chân mở một dự án mới. Lưu trước khi đổi mẫu hoặc nhấn Ctrl + Z để quay lại.\r\n'
 'Tệp có các tính năng này cần Khớp 2D 1.4. Nhập chuyển động 3D hiện chỉ dùng với người.\r\n\r\n'
 '1. Bấm Mở rồi chọn samples/Salute.khop. Cáo Lửa sẽ nâng kiếm chào.\r\n'
 '2. Bấm Bảng vẽ (B). Thử vẽ một nét trên mũ, đổi màu khăn rồi bấm Dùng bộ hình.\r\n'
 '3. Bấm Mốc xương (K). Ở hàng Bắp tay phải, thử kéo hình thoi từ khung 9 sang khung 11. Bấm Space để xem rồi bấm Áp dụng.\r\n'
 '4. Để tạo động tác riêng, dừng ở tư thế bạn thích. Bấm dấu + cạnh Nhập động tác. Chọn một ô rồi kéo chấm xanh để đặt mốc.\r\n'
 '5. Bấm Nhập động tác, chọn samples/Run.glb và đặt 10 khung. Bấm vào số độ để xoay góc ngang 90°.\r\n'
 '6. Nhấn Ctrl + S để tải tệp dự án .khop. Nút Mở dùng để mở lại tệp này.\r\n\r\n'
 'Dùng Nạp PNG trong Bảng vẽ để thử Fox-sheet.png hoặc Guardian-sheet.png. Hai bảng mẫu cùng có 17 ô.\r\n'
 'Bảng PNG chỉ chứa hình. Tệp .khop giữ cả mốc xương, ảnh, tỷ lệ cơ thể và chuyển động. Dùng bản 1.2 trở lên để mở dự án có mốc xương.\r\n'
 'Để đổi cả nhân vật, thả samples/Guardian.parts.zip vào ứng dụng, bấm Gắn bộ ảnh.\r\n'
 'Để thử ảnh rời, chọn bộ Xương trống. Bấm Gắn ảnh 2D, chọn tất cả PNG trong samples/Parts.\r\n'
 'Nếu hình bị trượt, trong ô bên phải kéo A về khớp, kéo B về phía đầu còn lại của mảnh.\r\n'
 'Bấm ? để xem thêm thao tác. Các tệp xuất được lưu trong thư mục tải xuống của trình duyệt.\r\n').encode('utf-8-sig'))
zip_path=out.with_suffix(out.suffix+'.zip')
files=[p for p in out.rglob('*') if p.is_file()]
if not zip_path.exists():
    with ZipFile(zip_path,'x') as z:
        for p in sorted(files):
            z.writestr(ZipInfo(p.relative_to(out).as_posix()),p.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
with ZipFile(zip_path) as z:
    assert z.testzip() is None and len(z.namelist())==len(files)
    for p in files:assert z.read(p.relative_to(out).as_posix())==p.read_bytes()
print(len(files),'files,',zip_path.stat().st_size,'bytes',sha256((out/'Khop2D.html').read_bytes()).hexdigest())
