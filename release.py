"""Build an offline game zip from this checkout after npm ci."""
from pathlib import Path
from subprocess import check_output
from zipfile import ZipFile, ZIP_DEFLATED
import sys
root = Path(__file__).resolve().parent
dest = Path(sys.argv[1]) if len(sys.argv)>1 else root.parent/'JEJU-3.zip'
files = check_output(['git','ls-files','-z'],cwd=root).decode().split('\0')
deps = root/'node_modules'
with ZipFile(dest,'w',ZIP_DEFLATED,compresslevel=7) as z:
    for name in files:
        if not name or name == 'public/house.png' or name.startswith('screenshots/'): continue
        data=(root/name).read_bytes()
        if name.endswith('.cmd'): data=data.replace(b'\r\n',b'\n').replace(b'\n',b'\r\n')
        z.writestr('jeju/'+name,data)
    for f in (deps/'ws').rglob('*'):
        if f.is_file(): z.write(f,'jeju/'+f.relative_to(root).as_posix())
    vendor={'three.js':'three/build/three.module.js','three.core.js':'three/build/three.core.js','icons.js':'lucide/dist/umd/lucide.min.js'}
    for font,weight in [('anton',400),('barlow-condensed',600),('barlow-condensed',700),('ibm-plex-mono',500)]:
        vendor[f'{font}{weight}.woff2']=f'@fontsource/{font}/files/{font}-latin-{weight}-normal.woff2'
    for dep in ['three','lucide','@fontsource/anton','@fontsource/barlow-condensed','@fontsource/ibm-plex-mono']:
        vendor['notices/'+dep.split('/')[-1]+'.txt']=dep+'/LICENSE'
    for key,val in vendor.items():z.write(deps/val,'jeju/vendor/'+key)
print(dest,dest.stat().st_size)
