/** Where the natural voice comes from. A change of the revision downloads everything again. */
const REVISION = 'cf37b65bbce28544e5cecc6ab826b05548c590d8'
export const SOURCE = `https://huggingface.co/hsc666/Kokoro-82M-v1.1-zh-ONNX-webgpu/resolve/${REVISION}/`

/** In Cache Storage. */
export const CACHE_PREFIX = 'natural-voice-'
export const CACHE_NAME = CACHE_PREFIX + REVISION.slice(0, 8)
export const SOUNDS_NAME = `${CACHE_NAME}-sounds`

/** After a break in the connection. */
export const RETRY_MS = 1000

export const SAMPLE_RATE = 24_000

/** One request. The model has several, so that an interruption loses little. */
export interface FilePart {
  url: string
  /** Of the whole file; missing if this is all of it. */
  range?: { from: number; to: number }
  size: number
  sha256: string
}

const MODEL = {
  url: `${SOURCE}onnx/model_fp16.onnx`,
  size: 177_437_791,
  partSize: 8 * 1024 * 1024,
}
const PART_SUMS = [
  '700b7da77c7572b7eb27a5a0a46372a99816ab2fb1bc3805a9a0ac8532d756aa',
  '3e7cea6b34061919155ad2a9c38da6a44ad79a793ab53ee24791d223c473b60d',
  '64e1e2ef94ce4807c1db1977316f7f7bc9dd1007a90ee6c0f644bc7ca4e66b2d',
  'ad6bbff9de5689592c0bb6cb5022ce8c6a5d0ec2d7b04254e50dd5210095e2cf',
  '8f5f04457b82173e1c830daec557a4599042769c38c38d810c3445726b99eb9e',
  '1aea36ae547d6eb6bc8b725aaff99b3a638999ab7da5725891f413ab78333ba5',
  '16f8873926e02d0215e8097a1f63c46f6de848b5dcd7f6c942aeda97e05ceb9a',
  '42c44444e1cd630a5113d1f60cd5fbaed8f4ff70f718613c8ce9a4b3316c486d',
  '0e82cab94f4663f58dfaeb3ffe45030ce542722f89268d3abbe556fe201b3a49',
  '994e93c64431536cf9ab48bcfbb7e93406499628fd5496185b762db6bce41ea9',
  '44f9f5f0a507698739069db6ecfee90fb40a17ae5696b840e951f8b4fed8e977',
  'd643da6e0ae5cc783c35fcad3d1e0d4f48f8cdde3d6e7181040de707ae35a4e9',
  '75860e299884c029f13010d87f4306e479acafc69456ff1382df80a7f623307a',
  '4d8859bedcc9d1d5db9b90a4ef3524602dfd936b24e3295610a38c2a5c0fcc36',
  '8cfb829d9aeb3a3706d6bfb31234ff0c8aca9f889e62d941ed36e9e7914332af',
  '5b798c54259fdd7d212d8970e419b2e7c354cd50c1c327ffa993d4acc46fd563',
  '7dac51d8de2725849f62b161754bab3e16fc94b1b9a9079542c7ffad20d35af6',
  '3b56ee5e4510462b07fe974d08f88f2bbdb4956f6cd79873af5f8a60000571c5',
  '1b27e31f83ac2aacb3843738ac094313f627a7bcfe47009db79b443a0896b7de',
  '6b20c767a241ecfc056f05c16d534cf3fde10151f02f87a1f702fd304e626a37',
  '3200e7c98d0247ec2effe5f264044e438a29ff0b52b6346363d361a05bd28e72',
  'c9657ceea08c9a62fe98f6be6a859bc005e2a3dd6a420557747653c2f002034d',
]
export const MODEL_PARTS: FilePart[] = PART_SUMS.map((sha256, i) => {
  const from = i * MODEL.partSize
  const to = Math.min(from + MODEL.partSize, MODEL.size)
  return { url: MODEL.url, range: { from, to }, size: to - from, sha256 }
})

export const TOKENIZER: FilePart = {
  url: `${SOURCE}tokenizer.json`,
  size: 4944,
  sha256: '5715a60b09d5e4b9074435d68c6ccd5675b9d48b220e109fdea3cda681e23d15',
}
