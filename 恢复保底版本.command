#!/bin/zsh
set -e
TASK_PROJECT="$(cd -- "$(dirname -- "$0")" && pwd)"
python3 - "$TASK_PROJECT" <<'PY'
from pathlib import Path
import sys,hashlib,json,zipfile,datetime,shutil
root=Path(sys.argv[1]);baseline=root/'versions'/'baseline-before-organic-scatter'
manifest=json.loads((baseline/'SHA256.json').read_text())
for rel,digest in manifest.items():
    if hashlib.sha256((baseline/rel).read_bytes()).hexdigest()!=digest:
        raise SystemExit('保底文件校验失败，未执行恢复：'+rel)
backup=root/('恢复前自动备份-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'.zip')
with zipfile.ZipFile(backup,'w',zipfile.ZIP_DEFLATED) as archive:
    for rel in manifest:
        current=root/rel
        if current.is_file():archive.write(current,rel)
for rel in manifest:
    target=root/rel;target.parent.mkdir(parents=True,exist_ok=True)
    temporary=target.with_name(target.name+'.restore-tmp')
    shutil.copy2(baseline/rel,temporary);temporary.replace(target)
print('已恢复保底版本。刷新 http://localhost:4175/ 即可。')
print('恢复前版本已自动备份：'+str(backup))
PY
