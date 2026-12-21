import { Texture } from 'three';
export class KTX2Loader {
  setTranscoderPath(){return this;}
  setWorkerLimit(){return this;}
  detectSupport(){return this;}
  async loadAsync(){return new Texture();}
}
