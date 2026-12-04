import {pipeline,env} from '@huggingface/transformers';
env.cacheDir='./data/models';env.backends.onnx.wasm.numThreads=2;
console.log('Loading translation model');
const pipe=await pipeline('translation','./data/models/Xenova/opus-mt-en-ROMANCE',{dtype:'q8',session_options:{intraOpNumThreads:2}});
for(const text of ['Explodes on death, dealing this card\'s max health as damage.','After attacking, heal for 40% of the damage dealt to the opponent.','Rollable after beating Ninja Village - Awakened Dark Avenger']) {const t=Date.now();console.log(text,await pipe('>>pt_BR<< '+text,{max_new_tokens:128}),Date.now()-t)}
await pipe.dispose();

