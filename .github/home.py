import re
p='src/ui/Scene.tsx';s=open(p).read()
def sub(a,b):
    global s
    assert s.count(a)==1,a; s=s.replace(a,b)
sub("  const still = [useCalm(), useReader()].some(Boolean);","  const still = [useCalm(), useReader(), getData().settings.numbers].some(Boolean);")
sub("import { paperFor,","import { getData } from '../store';\nimport { paperFor,")
sub("  useNowAndThen(TURN.board, wait, () => {","""  useEffect(() => console.log('HOME act ' + act + ' ' + scene.piece.join('.')), [act, scene]);
  useEffect(() => {
    let was = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      if (now - was > 1300) console.log('HOME timer late ' + (now - was - 500));
      was = now;
    }, 500);
    return () => clearInterval(id);
  }, []);
  useNowAndThen(TURN.board, wait, () => {
    console.log('HOME turn');""")
open(p,'w').write(s)
