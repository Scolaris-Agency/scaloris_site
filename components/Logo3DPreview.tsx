'use client';

// Used both by the standalone inspection route (app/preview/logo-3d) and,
// via Logo3DHero.tsx, embedded in the real homepage hero when no image has
// been uploaded for it — see components/sections/HeroSection.tsx.
//
// Rendering matches the standalone Vite preview of the glass logo: the GLB's
// own materials are used as-is (glass with transmission/clearcoat and the
// baked blue→cyan gradient), lit by an environment built from Lightformers.
// No material override, no postprocessing: a Bloom pass paints a visible
// rectangle over the canvas.
import { Component, Suspense, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  Bounds,
  Center,
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  useGLTF,
} from '@react-three/drei';
import * as THREE from 'three';

export interface Logo3DPreviewProps {
  /** Public path to the .glb file, e.g. "/models/Scaloris_model.glb". */
  modelUrl: string;
  /** Defaults to filling its parent — pass a sized wrapper to constrain it. */
  className?: string;
  backgroundColor?: string;
  /** Drag/touch to orbit manually. Default true. */
  interactive?: boolean;
  /** Turns on its own regardless of `interactive` — pauses while dragged. Default true. */
  autoRotate?: boolean;
  /** Scroll/pinch to zoom. Default true — set false where that would fight page scroll. */
  enableZoom?: boolean;
}

// Transmission refracts the scene's own background, so a truly transparent
// canvas makes the glass render solid. When "transparent" is requested the
// scene still gets this dark navy (the glass needs something to refract) and
// the wrapper fades the canvas edges out with a mask so no rectangle shows.
const SCENE_BACKGROUND = '#050b1c';
const EDGE_FADE = 'radial-gradient(closest-side, #000 86%, transparent 100%)';

function LoadingOverlay() {
  return (
    <Html center>
      <div className="flex flex-col items-center gap-3 text-sm text-neutral-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-600 border-t-neutral-200" />
        Chargement du modèle…
      </div>
    </Html>
  );
}

function ErrorOverlay({ message }: { message: string }) {
  return (
    <Html center>
      <div className="max-w-xs rounded-lg border border-red-800 bg-red-950 px-4 py-3 text-center text-sm text-red-300 shadow-sm">
        <p className="font-medium">Impossible de charger le modèle 3D</p>
        <p className="mt-1 text-xs opacity-80">{message}</p>
      </div>
    </Html>
  );
}

// useGLTF suspends while loading and throws on failure — a Suspense fallback
// covers the loading state, but catching the throw needs a real React error
// boundary (no hook equivalent exists), hence the class component.
class ModelErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('Logo3DPreview: échec du chargement du modèle', error);
  }

  render() {
    if (this.state.error) {
      return <ErrorOverlay message={this.state.error.message || 'Fichier introuvable ou invalide.'} />;
    }
    return this.props.children;
  }
}

function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  // Clone so repeated mounts (e.g. React StrictMode double-invoke in dev)
  // never share the cached useGLTF scene graph.
  return <primitive object={scene.clone(true)} />;
}

export function Logo3DPreview({
  modelUrl,
  className,
  backgroundColor = SCENE_BACKGROUND,
  interactive = true,
  autoRotate = true,
  enableZoom = true,
}: Logo3DPreviewProps) {
  const transparent = backgroundColor === 'transparent';
  const sceneBackground = transparent ? SCENE_BACKGROUND : backgroundColor;
  return (
    <div
      className={className ?? 'h-dvh w-full'}
      style={{
        touchAction: interactive ? 'none' : undefined,
        ...(transparent ? { maskImage: EDGE_FADE, WebkitMaskImage: EDGE_FADE } : null),
      }}
    >
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
        camera={{ position: [0, 0, 9], fov: 35, near: 0.1, far: 1000 }}
      >
        <color attach="background" args={[sceneBackground]} />
        <Suspense fallback={<LoadingOverlay />}>
          <ModelErrorBoundary>
            {/* Local light-box environment (no HDRI fetch) — what the glass
                reflects and refracts. */}
            <Environment resolution={512}>
              <Lightformer form="rect" intensity={4} position={[0, 5, 5]} scale={[12, 3, 1]} />
              <Lightformer form="rect" intensity={3} position={[-6, 0, 3]} scale={[1.5, 10, 1]} />
              <Lightformer form="rect" intensity={3} position={[6, 0, 3]} scale={[1.5, 10, 1]} />
              <Lightformer form="rect" intensity={6} color="#4fb4ff" position={[0, 0, -6]} scale={[14, 14, 1]} />
            </Environment>

            {/* <Bounds fit clip observe> auto-fits the camera to whatever
                size the model actually is. */}
            <Bounds fit clip observe margin={1.15}>
              <Center>
                <Model url={modelUrl} />
              </Center>
            </Bounds>
          </ModelErrorBoundary>
        </Suspense>

        <OrbitControls
          makeDefault
          enabled={interactive}
          enableZoom={interactive && enableZoom}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={0.3}
          maxDistance={100}
          autoRotate={autoRotate}
          autoRotateSpeed={1.2}
        />
      </Canvas>
    </div>
  );
}
