import {Object3D,Vector3,Quaternion} from 'three';

/** Pose a skinned arm in world space. Joint lengths and hand attachments come from the GLB. */
export function armSolver(rig:Object3D,side:'l'|'r'){
 const upper=rig.getObjectByName('upperarm'+side),fore=rig.getObjectByName('lowerarm'+side),tip=rig.getObjectByName('handslot'+side);
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),ab=new Vector3(),bc=new Vector3(),axis=new Vector3(),bend=new Vector3(),elbow=new Vector3(),goal=new Vector3(),h=new Vector3(),v=new Vector3(),from=new Vector3(),to=new Vector3(),q=new Quaternion(),parent=new Quaternion(),world=new Quaternion();
 function aim(joint:Object3D,child:Object3D,end:Vector3){joint.getWorldPosition(h);child.getWorldPosition(v);from.copy(v).sub(h).normalize();to.copy(end).sub(h).normalize();q.setFromUnitVectors(from,to);joint.getWorldQuaternion(world);joint.parent!.getWorldQuaternion(parent);joint.quaternion.copy(parent.invert().multiply(q).multiply(world));joint.updateWorldMatrix(false,true)}
 return (x:number,y:number,z:number)=>{if(!upper||!fore||!tip)return;upper.getWorldPosition(a);fore.getWorldPosition(b);tip.getWorldPosition(c);const l1=ab.subVectors(b,a).length(),l2=bc.subVectors(c,b).length();goal.set(x,y,z);axis.subVectors(goal,a);const d=Math.max(Math.abs(l1-l2)+.001,Math.min(l1+l2-.001,axis.length()));axis.normalize();goal.copy(a).addScaledVector(axis,d);const along=(d*d+l1*l1-l2*l2)/(2*d);bend.set(0,-1,side==='r'?.62:-.27);bend.addScaledVector(axis,-bend.dot(axis)).normalize();elbow.copy(a).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along)));aim(upper,fore,elbow);aim(fore,tip,goal)}
}
