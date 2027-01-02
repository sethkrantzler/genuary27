import React, { useEffect, useRef, useState } from 'react';
import GUI from 'lil-gui';
import { PromptHint } from '../../components/PromptHint';
import { useThree, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { CompletedSketch, FullScreenShader, useShaderTweakables } from '../../utils/utils';

const DAY1_FRAGMENT_SHADER = /* glsl */ `
  uniform vec2 uResolution;
  uniform float uTime;
  uniform sampler2D uCollage;
  uniform float uIterations;
  uniform float uSegments;
  uniform float uScale;
  uniform float uZoom;
  uniform float uScrollSpeed;
  uniform float uRotation;
  uniform float uKaleidoMix;
  uniform float uFractalMix;
  uniform float uWarp;
  uniform float uContrast;
  varying vec2 vUv;

  #define PI 3.14159265359

  mat2 rotate2d(float angle) {
    float s = sin(angle);
    float c = cos(angle);
    return mat2(c, -s, s, c);
  }

  vec2 kaleidoscope(vec2 p, float segments) {
    float angle = atan(p.y, p.x);
    float radius = length(p);
    float sector = 2.0 * PI / max(segments, 2.0);
    angle = mod(angle + sector * 0.5, sector) - sector * 0.5;
    angle = abs(angle);
    return vec2(cos(angle), sin(angle)) * radius;
  }

  float kochDistance(vec2 p) {
    float distanceFromEdge = 10.0;
    for (int i = 0; i < 7; i++) {
      if (float(i) >= uIterations) break;

      p *= uScale;
      p = rotate2d(PI / 3.0) * p;
      p.x = abs(p.x);
      p -= vec2(0.55, 0.38);

      float edge = abs(p.y) + abs(p.x) * 0.24;
      distanceFromEdge = min(distanceFromEdge, edge / pow(uScale, float(i + 1)));
    }
    return distanceFromEdge;
  }

  void main() {
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
    p = rotate2d(uRotation + uTime * 0.025) * p;

    vec2 folded = kaleidoscope(p, uSegments);
    vec2 pattern = mix(p, folded, uKaleidoMix);

    float koch = kochDistance(pattern * uZoom);
    float contours = 1.0 - smoothstep(0.006, 0.032, koch);

    vec2 textureUv = folded / uZoom;
    textureUv *= 0.72;
    textureUv += 0.5;

    float scroll = uTime * uScrollSpeed;
    textureUv.y += scroll;
    textureUv.x += sin(textureUv.y * 5.0 + uTime * 0.16) * uWarp;

    vec2 kochUv = textureUv + vec2(0.0, koch * uFractalMix * 0.08);
    vec3 collage = texture2D(uCollage, kochUv).rgb;

    vec3 ink = vec3(0.018, 0.026, 0.032);
    vec3 edgeColor = mix(vec3(0.22, 0.04, 0.48), vec3(1.0, 0.68, 0.18), smoothstep(-0.2, 0.8, p.y));
    vec3 color = mix(collage, edgeColor, contours * 0.72);
    color = mix(ink, color, uContrast);

    float vignette = smoothstep(1.15, 0.28, length(p));
    color *= vignette;
    gl_FragColor = vec4(color, 1.0);
  }
`;

const Day1Project = () => {
    const { camera, scene } = useThree();
    const [showOriginal, setShowOriginal] = useState(false);
    const [guiVisible, setGuiVisible] = useState(false);
    const guiRef = useRef<GUI | null>(null);
    const tapStartRef = useRef({ x: 0, y: 0 });
    const singleTapTimerRef = useRef<number | null>(null);
    const longPressTimerRef = useRef<number | null>(null);
    const longPressFiredRef = useRef(false);
    const texture = useLoader(THREE.TextureLoader, `${import.meta.env.BASE_URL}images/day1/collage.jpg`);
    const { controls, uniforms } = useShaderTweakables({
        uCollage: texture,
        uIterations: 4,
        uSegments: 8,
        uScale: 1.72,
        uZoom: 1.15,
        uScrollSpeed: 0.08,
        uRotation: 0.12,
        uKaleidoMix: 0.82,
        uFractalMix: 0.55,
        uWarp: 0.018,
        uContrast: 1.35,
    });

    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    useEffect(() => {
        camera.position.set(0, 0, 1.5);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
    }, [camera]);

    useEffect(() => {
        scene.background = new THREE.Color(0, 0, 0);
    }, [scene]);

    useEffect(() => {
        if (!showOriginal) return;

        const overlay = document.createElement('div');
        overlay.style.position = 'fixed';
        overlay.style.inset = '0';
        overlay.style.zIndex = '2000';
        overlay.style.display = 'flex';
        overlay.style.alignItems = 'center';
        overlay.style.justifyContent = 'center';
        overlay.style.background = '#000';
        overlay.style.cursor = 'pointer';

        const image = document.createElement('img');
        image.src = `${import.meta.env.BASE_URL}images/day1/collage.jpg`;
        image.alt = 'Original collage';
        image.draggable = false;
        image.style.width = 'calc(100% - 64px)';
        image.style.height = 'calc(100% - 64px)';
        image.style.objectFit = 'contain';

        overlay.appendChild(image);
        document.body.appendChild(overlay);

        const handleDoubleClick = () => setShowOriginal(false);
        const handleOverlayPointerDown = (event: PointerEvent) => {
            if (event.pointerType === 'mouse') return;
            tapStartRef.current = { x: event.clientX, y: event.clientY };
            longPressFiredRef.current = false;
            if (longPressTimerRef.current !== null) {
                window.clearTimeout(longPressTimerRef.current);
            }
            longPressTimerRef.current = window.setTimeout(() => {
                longPressFiredRef.current = true;
                setShowOriginal(false);
                longPressTimerRef.current = null;
            }, 550);
        };
        const handleOverlayPointerMove = (event: PointerEvent) => {
            if (event.pointerType === 'mouse') return;
            const travel = Math.hypot(
                event.clientX - tapStartRef.current.x,
                event.clientY - tapStartRef.current.y,
            );
            if (travel > 12 && longPressTimerRef.current !== null) {
                window.clearTimeout(longPressTimerRef.current);
                longPressTimerRef.current = null;
            }
        };
        const handleOverlayPointerUp = (event: PointerEvent) => {
            if (event.pointerType === 'mouse') return;
            if (longPressTimerRef.current !== null) {
                window.clearTimeout(longPressTimerRef.current);
                longPressTimerRef.current = null;
            }
        };

        overlay.addEventListener('dblclick', handleDoubleClick);
        overlay.addEventListener('pointerdown', handleOverlayPointerDown);
        overlay.addEventListener('pointermove', handleOverlayPointerMove);
        overlay.addEventListener('pointerup', handleOverlayPointerUp);

        return () => {
            overlay.removeEventListener('dblclick', handleDoubleClick);
            overlay.removeEventListener('pointerdown', handleOverlayPointerDown);
            overlay.removeEventListener('pointermove', handleOverlayPointerMove);
            overlay.removeEventListener('pointerup', handleOverlayPointerUp);
            if (longPressTimerRef.current !== null) {
                window.clearTimeout(longPressTimerRef.current);
                longPressTimerRef.current = null;
            }
            overlay.remove();
        };
    }, [showOriginal]);

    useEffect(() => {
        let isPointerDown = false;

        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (target?.closest('.lil-gui')) {
                isPointerDown = false;
                return;
            }
            if (showOriginal) return;
            isPointerDown = true;
            tapStartRef.current = { x: event.clientX, y: event.clientY };
        };

        const handlePointerMove = (event: PointerEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (!isPointerDown || target?.closest('.lil-gui')) return;

            const rect = document.documentElement.getBoundingClientRect();
            const normalizedX = THREE.MathUtils.clamp((event.clientX - rect.left) / rect.width, 0, 1);
            const normalizedY = THREE.MathUtils.clamp(1 - (event.clientY - rect.top) / rect.height, 0, 1);

            controls.uZoom = THREE.MathUtils.lerp(0.01, 1.5, normalizedX);
            controls.uSegments = Math.round(THREE.MathUtils.lerp(3, 16, normalizedY));
        };

        const handlePointerUp = (event: PointerEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (target?.closest('.lil-gui')) {
                isPointerDown = false;
                return;
            }
            isPointerDown = false;
        };

        window.addEventListener('pointerdown', handlePointerDown);
        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);

        return () => {
            window.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
        };
    }, [controls, showOriginal]);

    useEffect(() => {
        const clearLongPress = () => {
            if (longPressTimerRef.current !== null) {
                window.clearTimeout(longPressTimerRef.current);
                longPressTimerRef.current = null;
            }
        };

        const handleTouchStart = (event: PointerEvent) => {
            if (event.pointerType === 'mouse' || showOriginal) return;

            const target = event.target instanceof Element ? event.target : null;
            if (target?.closest('.lil-gui')) return;

            tapStartRef.current = { x: event.clientX, y: event.clientY };
            longPressFiredRef.current = false;
            clearLongPress();
            longPressTimerRef.current = window.setTimeout(() => {
                longPressFiredRef.current = true;
                setGuiVisible(false);
                setShowOriginal(true);
                longPressTimerRef.current = null;
            }, 550);
        };

        const handleTouchMove = (event: PointerEvent) => {
            if (event.pointerType === 'mouse') return;
            const travel = Math.hypot(
                event.clientX - tapStartRef.current.x,
                event.clientY - tapStartRef.current.y,
            );
            if (travel > 12) clearLongPress();
        };

        const handleTouchEnd = (event: PointerEvent) => {
            if (event.pointerType === 'mouse') return;

            clearLongPress();
            if (longPressFiredRef.current) {
                longPressFiredRef.current = false;
                return;
            }

            const target = event.target instanceof Element ? event.target : null;
            if (target?.closest('.lil-gui')) return;

            const travel = Math.hypot(
                event.clientX - tapStartRef.current.x,
                event.clientY - tapStartRef.current.y,
            );
            if (travel > 12) return;

            if (singleTapTimerRef.current !== null) {
                window.clearTimeout(singleTapTimerRef.current);
            }
            singleTapTimerRef.current = window.setTimeout(() => {
                if (!showOriginal) setGuiVisible((current) => !current);
                singleTapTimerRef.current = null;
            }, 0);
        };

        window.addEventListener('pointerdown', handleTouchStart);
        window.addEventListener('pointermove', handleTouchMove);
        window.addEventListener('pointerup', handleTouchEnd);
        return () => {
            window.removeEventListener('pointerdown', handleTouchStart);
            window.removeEventListener('pointermove', handleTouchMove);
            window.removeEventListener('pointerup', handleTouchEnd);
            clearLongPress();
            if (singleTapTimerRef.current !== null) {
                window.clearTimeout(singleTapTimerRef.current);
            }
        };
    }, [showOriginal]);

    useEffect(() => {
        const gui = new GUI({ title: 'Day 1' });
        guiRef.current = gui;
        gui.hide();

        const stopGuiPropagation = (event: PointerEvent) => {
            event.stopPropagation();
        };
        gui.domElement.addEventListener('pointerdown', stopGuiPropagation, true);
        gui.domElement.addEventListener('pointermove', stopGuiPropagation, true);
        gui.domElement.addEventListener('pointerup', stopGuiPropagation, true);
        gui.add(controls, 'uIterations', 1, 7, 1).name('Fractal iterations');
        gui.add(controls, 'uSegments', 3, 16, 1).name('Kaleidoscope segments');
        gui.add(controls, 'uScale', 1.2, 2.5, 0.01).name('Koch scale');
        gui.add(controls, 'uZoom', 0.01, 1.5, 0.01).name('Pattern zoom');
        gui.add(controls, 'uScrollSpeed', -0.15, 0.15, 0.005).name('Texture Y scroll');
        gui.add(controls, 'uRotation', -Math.PI, Math.PI, 0.01).name('Rotation');
        gui.add(controls, 'uKaleidoMix', 0, 1, 0.01).name('Kaleidoscope mix');
        gui.add(controls, 'uFractalMix', 0, 1.5, 0.01).name('Fractal texture warp');
        gui.add(controls, 'uWarp', 0, 0.12, 0.001).name('Texture warp');
        gui.add(controls, 'uContrast', 0.5, 2, 0.01).name('Contrast');

        const toggleGUIVisibility = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() === 'h') {
                setGuiVisible((current) => !current);
            }
        };

        window.addEventListener('keydown', toggleGUIVisibility);
        return () => {
            window.removeEventListener('keydown', toggleGUIVisibility);
            gui.domElement.removeEventListener('pointerdown', stopGuiPropagation, true);
            gui.domElement.removeEventListener('pointermove', stopGuiPropagation, true);
            gui.domElement.removeEventListener('pointerup', stopGuiPropagation, true);
            guiRef.current = null;
            gui.destroy();
        };
    }, [controls]);

    useEffect(() => {
        if (!guiRef.current) return;
        guiRef.current.domElement.style.display = guiVisible ? '' : 'none';
    }, [guiVisible]);

    return (
        <>
            <CompletedSketch day={1} />
            {!showOriginal && (
                <FullScreenShader
                    fragmentShader={DAY1_FRAGMENT_SHADER}
                    uniforms={uniforms}
                    onClick={() => setShowOriginal(true)}
                />
            )}

            {!showOriginal && (
                <PromptHint
                    prompt={'No AI could do this.'}
                    hint={'Drag: X = zoom, Y = segments · H/single tap = controls · Double-click/long press = original'}
                />
            )}
        </>
    );
};

export default Day1Project;
