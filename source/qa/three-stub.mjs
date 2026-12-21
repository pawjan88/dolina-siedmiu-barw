export * from '../../dist/vendor/three.module.min.js';
import { Texture } from '../../dist/vendor/three.module.min.js';
export class WebGLRenderer {
  constructor(){this.domElement=document.createElement('canvas');this.shadowMap={};this.ratio=1;}
  render(s,c){s.updateMatrixWorld();c.updateMatrixWorld();}
  setSize(){}
  getPixelRatio(){return this.ratio;}
  setPixelRatio(n){this.ratio=n;}
}
export class TextureLoader {
  setCrossOrigin(){return this;}
  setRequestHeader(){return this;}
  load(url,callback){const tex=new Texture();queueMicrotask(()=>callback?.(tex));return tex;}
}
