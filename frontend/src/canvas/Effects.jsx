import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';

// One composer, two cheap passes. Bloom only catches pixels above the threshold (1.0), which
// only the toneMapped={false} emissive pins, streetlights and the turf ring reach.
// Depth of field was left out on purpose: it costs a full-res CoC + blur pass and blurs the
// labels people need to read on a dashboard.
export default function Effects({ intensity, threshold, smoothing, vignette }) {
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={intensity} luminanceThreshold={threshold} luminanceSmoothing={smoothing} radius={0.7} />
      <Vignette offset={0.3} darkness={vignette} eskil={false} />
    </EffectComposer>
  );
}
