from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import shutil
import sys
root=Path(sys.argv[1])
out=root/'dist/projekt'
out.mkdir(parents=True,exist_ok=True)
for parent, dest in [('README.md','instrukcja.md'),('TESTY.md','testy.md'),('licenses/ZASOBY.md','licencje.md')]:
    shutil.copyfile(root/parent,out/dest)
files=[p for p in (root/'dist').rglob('*') if p.is_file() and out not in p.parents]
for subset,filename in [(False,'dolina-projekt.zip'),(True,'dolina-tekstury-4k.zip')]:
    with ZipFile(out/filename,'w',ZIP_DEFLATED,compresslevel=9) as z:
        for p in files:
            if ('-4k.' in p.name or p.name.startswith('m-'))==subset:
                if p.name=='index.html':
                    z.writestr('dist/index.html',p.read_text().replace('      <a class="project-link" href="projekt/">Pliki gry</a>\n',''))
                else:
                    z.write(p,p.relative_to(root))
        if not subset:
            for folder in ['source','licenses']:
                for p in (root/folder).rglob('*'):
                    if p.is_file() and not set(p.parts).intersection({'node_modules','__pycache__'}): z.write(p,p.relative_to(root))
            for name in ['README.md','TESTY.md']:z.write(root/name,name)
    print(filename,(out/filename).stat().st_size)
