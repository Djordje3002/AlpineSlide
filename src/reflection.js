import * as T from 'three'

// Only reflect nearby, high-contrast objects. Reflected geometry uses a
// separate camera layer to avoid drawing the whole town twice per frame.
export function reflectObjects(root){
  root.traverse(o=>{
    if((o.isMesh&&!o.material.transparent)||o.isLight)o.layers.enable(1)
  })
}

export function winterMirror(renderer){
  const target=new T.WebGLRenderTarget(1,1,{stencilBuffer:false})
  const eye=new T.PerspectiveCamera()
  eye.layers.set(1)
  const flip=new T.Matrix4().makeScale(1,-1,1)
  const view=new T.Matrix4()
  return (scene,camera,surface,enabled,detail=false)=>{
    const {width,height}=renderer.domElement
    surface.mirror.value=enabled?target.texture:null
    surface.resolution.value.set(width,height,enabled?1:0)
    if(!enabled)return
    const divisor=detail?2:4
    target.setSize(Math.ceil(width/divisor),Math.ceil(height/divisor))
    camera.updateMatrixWorld()
    // Reflect both bases so the mirrored camera keeps its handedness.
    view.multiplyMatrices(flip,camera.matrixWorld).multiply(flip)
    view.decompose(eye.position,eye.quaternion,eye.scale)
    eye.projectionMatrix.copy(camera.projectionMatrix)
    eye.projectionMatrix.elements[9]*=-1
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    const clear=renderer.getClearAlpha()
    renderer.setClearAlpha(0);renderer.setRenderTarget(target)
    renderer.render(scene,eye)
    renderer.setRenderTarget(null);renderer.setClearAlpha(clear)
  }
}
