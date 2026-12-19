"""Assemble a local, immutable copy for testing and a ZIP for offline use."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from hashlib import sha256
from io import BytesIO
import re, sys
ROOT=Path(__file__).resolve().parents[1]
version=sys.argv[1] if len(sys.argv)>1 else '1.1'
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

for key in ['Khop2D.html','samples/Wave-Kick.glb','samples/Kick.bvh']:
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
for name,src in [('Five-motions.aseprite','test.aseprite'),('Five-motions.gif','test.gif')]:
    freeze('samples/'+name,(ROOT/'checks'/'formats'/src).read_bytes())
freeze('Start.txt',('Khớp 2D '+version+'\r\n\r\n'
 '1. Bấm đúp Khop2D.html để chạy trên Chrome hoặc Edge.\r\n'
 '2. Chọn Vũ khí phải, bấm Mẫu, đổi kiếm thành rìu. Thử Chạy và Chém.\r\n'
 '3. Bấm Đầu rồi bấm Vẽ để chỉnh mũ trong lúc nhân vật đang chạy.\r\n'
 '4. Bấm Nhập động tác, mở samples/Wave-Kick.glb, chọn Nhập cả 2 động tác.\r\n'
 '5. Nhấn Ctrl + S để tải tệp dự án .khop. Nút Mở dùng để mở lại tệp này.\r\n\r\n'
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
