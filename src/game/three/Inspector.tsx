import { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Match } from '../engine';
import { Warrior } from './Warrior';
import { SceneBoundary } from './Arena';

function Pose({kind, angle, still}: {kind:number; angle:number; still:boolean}) {
  const m = useMemo(() => {
    const match = new Match(kind, (kind + 1) % 3);
    match.fighters[0].x = 550;
    match.ai = false;
    return match;
  }, [kind]);
  useFrame((_,dt) => { if (!still) { m.time += dt; m.fighters[0].age += dt; } }, -2);
  return <group rotation={[0,angle-1.02,0]}><Warrior m={m} index={0} paused={still}/></group>;
}

export default function Inspector({kind}: {kind:number}) {
  const [angle, rotate] = useState(0), [fail, setFail] = useState(false);
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const drag = useRef<number|null>(null);
  return <div className="inspector" role="group" aria-label="전투 모델 전신 미리보기"
    onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); rotate(a => a + (e.key === 'ArrowLeft' ? -.3 : .3)); } }}
    onPointerDown={e => { if ((e.target as Element).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current=e.clientX; }}
    onPointerMove={e => { if (drag.current===null) return; const dx=e.clientX-drag.current; drag.current=e.clientX; rotate(a=>a+dx*.025); }}
    onLostPointerCapture={() => {drag.current=null;}}>
    {fail ? <img src={'/art/portrait-'+kind+'.webp'} alt="선택한 전사의 초상"/> : <SceneBoundary onFail={()=>setFail(true)}>
      <Canvas camera={{position:[0,1.16,3.6],fov:35}} dpr={[.8,1.1]} frameloop={still?'demand':'always'} onCreated={({camera})=>camera.lookAt(0,.95,0)}>
        <color attach="background" args={['#222222']}/><hemisphereLight args={['#e9f1ff','#8c7462',2]}/><directionalLight position={[3,5,4]} intensity={3.4}/><directionalLight position={[-3,4,-3]} color="#ffbc74" intensity={3.8}/>
        <mesh position={[0,-.10,0]}><cylinderGeometry args={[1.1,1.15,.14,48]}/><meshStandardMaterial color="#635b52"/></mesh>
        <Suspense fallback={null}><Pose kind={kind} angle={angle} still={still}/></Suspense>
      </Canvas></SceneBoundary>}
    {fail ? <small>전사 초상</small> : <button className="rotate-model" type="button" onClick={()=>rotate(a=>a+Math.PI/4)}>모델 회전 ↻</button>}
  </div>;
}
