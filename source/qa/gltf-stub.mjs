import { GLTFLoader as Loader } from '../../dist/vendor/addons/loaders/GLTFLoader.js';
import { readFile } from 'node:fs/promises';
export class GLTFLoader extends Loader {
  async loadAsync(path){
    const raw=await readFile(new URL('../../dist/'+path,import.meta.url));
    return await this.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
  }
}
