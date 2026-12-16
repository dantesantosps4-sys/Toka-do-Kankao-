import sys,subprocess
from PIL import Image
# uso: sheet.py video saida.png f1,f2,... (frames locais do vídeo) [colunas]
v,out,fr=sys.argv[1],sys.argv[2],[int(x) for x in sys.argv[3].split(",")]; cols=int(sys.argv[4]) if len(sys.argv)>4 else 3
ims=[]
for n in fr:
    subprocess.run(["ffmpeg","-v","error","-y","-i",v,"-vf",f"select=eq(n\\,{n})","-vframes","1","/tmp/_f.png"],check=True); ims.append(Image.open("/tmp/_f.png").convert("RGB"))
w,h=ims[0].size; tw=640; th=int(h*tw/w); rows=(len(ims)+cols-1)//cols
S=Image.new("RGB",(tw*cols,th*rows))
for i,im in enumerate(ims): S.paste(im.resize((tw,th)),((i%cols)*tw,(i//cols)*th))
S.save(out)
