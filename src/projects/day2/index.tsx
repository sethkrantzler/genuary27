import React, { useEffect, useMemo, useRef, useState } from 'react';
import GUI from 'lil-gui';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
    EffectComposer,
    GlitchPass,
    RenderPass,
    UnrealBloomPass,
} from 'three-stdlib';
import { PromptHint } from '../../components/PromptHint';
import { CompletedSketch } from '../../utils/utils';

const LOGO_IMAGE_NAMES = [
    'Accessibility Wizard.png',
    'Add New Hardware.png',
    'Alert.png',
    'Audio CD.png',
    'Backup Wizard.png',
    'Backups.png',
    'Briefcase.png',
    'Camcorder.png',
    'Command Prompt.png',
    'Computer to Computer connection.png',
    'Critical.png',
    'cursor.png',
    'Data Execution Prevention.png',
    'Date and Region.png',
    'Delete Confirmation.png',
    'Delete Internet History.png',
    'Dialer.png',
    'Digital Camera.png',
    'Disk Defragmenter.png',
    'Entire Network.png',
    'Event Viewer.png',
    'Fax Console.png',
    'Freecell.png',
    'Game Controller.png',
    'Internet Hearts.png',
    'Phone.png',
    'recyclebin.png',
    'Unknown Disc.png',
];
const LOGO_IMAGE_PATHS = LOGO_IMAGE_NAMES.map(
    (name) => `${import.meta.env.BASE_URL}images/day2/optimized/${encodeURIComponent(name)}`,
);
const CRITICAL_LOGO_INDEX = LOGO_IMAGE_NAMES.indexOf('Critical.png');
const RECYCLE_LOGO_INDEX = LOGO_IMAGE_NAMES.indexOf('recyclebin.png');
const ALERT_LOGO_INDEX = LOGO_IMAGE_NAMES.indexOf('Alert.png');
const BLISS_IMAGE_PATH = `${import.meta.env.BASE_URL}images/bliss.png`;
const BSOD_IMAGE_PATH = `${import.meta.env.BASE_URL}images/day2/optimized/Windows_9X_BSOD.png`;
const SPAWN_DEPTH = 12;
const INTERNET_LINE_COUNT = 160;
const INTERNET_LINE_DEPTH = 90;
const MOBILE_BREAKPOINT = 768;

type TunnelSettings = {
    spiralSize: number;
    spiralWidth: number;
    falloffScale: number;
    particleSpeed: number;
    particleAmount: number;
    eyeVerticalPosition: number;
    mouthVerticalPosition: number;
    eatScaleStrength: number;
    eatFaceScaleMultiplier: number;
};

type EatMotion = {
    bob: number;
    scale: number;
    tiltX: number;
    tiltY: number;
    tiltZ: number;
};

type EatPulseRef = {
    current: number;
};

type TunnelParticle = {
    branch: number;
    angle: number;
    radiusOffset: number;
    z: number;
    speedScale: number;
    size: number;
    rotation: number;
};

function createParticleGroups(
    amount: number,
    imageCount: number,
    excludedImageIndices: number[] = [],
): TunnelParticle[][] {
    const groups = Array.from({ length: imageCount }, () => [] as TunnelParticle[]);
    const availableImageIndices = Array.from({ length: imageCount }, (_, index) => index)
        .filter((index) => !excludedImageIndices.includes(index));

    for (let index = 0; index < amount; index += 1) {
        const imageIndex = availableImageIndices[
            Math.floor(Math.random() * availableImageIndices.length)
        ];
        const group = groups[imageIndex];
        group.push({
            branch: Math.floor(Math.random() * 4),
            angle: (Math.random() - 0.5) * 0.2,
            radiusOffset: Math.random() - 0.5,
            z: Math.random() * (SPAWN_DEPTH + 32) - 32,
            speedScale: 0.8 + Math.random() * 0.4,
            size: 0.3 + Math.random() * 0.4,
            rotation: Math.random() * Math.PI * 2,
        });
    }

    return groups;
}

function getTextureAspect(texture: THREE.Texture) {
    const image = texture.image;
    if (
        typeof image === 'object'
        && image !== null
        && 'width' in image
        && 'height' in image
        && typeof image.width === 'number'
        && typeof image.height === 'number'
        && image.height > 0
    ) {
        return image.width / image.height;
    }

    return 1;
}

function getWindowDimensions(
    camera: THREE.Camera,
    texture: THREE.Texture,
    falloffScale: number,
    viewportWidth: number,
    viewportHeight: number,
) {
    const depth = falloffScale + 20;
    const fov = camera instanceof THREE.PerspectiveCamera ? 100 : 90;
    const height = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * depth * 0.42;
    const aspect = getTextureAspect(texture);
    const viewportWorldWidth = 2
        * Math.tan(THREE.MathUtils.degToRad(fov / 2))
        * depth
        * (viewportWidth / viewportHeight);
    const width = viewportWidth <= MOBILE_BREAKPOINT
        ? viewportWorldWidth * 0.8
        : height * aspect;
    const imageHeight = width / aspect;
    const border = imageHeight * 0.02;
    const titleHeight = imageHeight * 0.1;

    return {
        depth,
        width,
        height: imageHeight,
        border,
        titleHeight,
        frameWidth: width + border * 2,
        frameHeight: height + titleHeight + border * 2,
        frameCenterY: titleHeight / 2,
    };
}

function updateWindowOrientation(
    time: number,
    cameraOrientation: THREE.Quaternion,
    wobble: THREE.Euler,
    localOrientation: THREE.Quaternion,
    orientation: THREE.Quaternion,
    eatMotion: EatMotion,
) {
    wobble.set(
        Math.sin(time * 0.73) * 0.08 + eatMotion.tiltX,
        Math.sin(time * 0.57 + 0.8) * 0.09 + eatMotion.tiltY,
        Math.sin(time * 0.5) * 0.28
            + Math.sin(time * 1.15 + 1.2) * 0.08
            + eatMotion.tiltZ,
    );
    localOrientation.setFromEuler(wobble);
    orientation.copy(cameraOrientation).multiply(localOrientation);
}

function getWindowEatMotion(time: number, lastResetTime: number, scaleStrength: number): EatMotion {
    const elapsed = time - lastResetTime;
    if (elapsed < 0 || elapsed > 0.55) {
        return { bob: 0, scale: 0, tiltX: 0, tiltY: 0, tiltZ: 0 };
    }

    const decay = Math.exp(-elapsed * 9);
    return {
        bob: Math.sin(elapsed * 55) * decay * 0.06,
        scale: Math.cos(elapsed * 42) * decay * scaleStrength,
        tiltX: Math.cos(elapsed * 53) * decay * 0.04,
        tiltY: Math.sin(elapsed * 47 + 0.7) * decay * 0.035,
        tiltZ: Math.sin(elapsed * 38) * decay * 0.06,
    };
}

function getWindowDepthWobble(time: number) {
    return Math.sin(time * 0.85) * 1.35 + Math.sin(time * 1.7 + 0.6) * 0.4;
}

function BlissWindowFrame({
    texture,
    falloffScale,
    eatPulse,
    eatScaleStrength,
}: {
    texture: THREE.Texture;
    falloffScale: number;
    eatPulse: EatPulseRef;
    eatScaleStrength: number;
}) {
    const { camera, size } = useThree();
    const group = useRef<THREE.Group>(null);
    const direction = useMemo(() => new THREE.Vector3(), []);
    const up = useMemo(() => new THREE.Vector3(), []);
    const orientation = useMemo(() => new THREE.Quaternion(), []);
    const localOrientation = useMemo(() => new THREE.Quaternion(), []);
    const wobble = useMemo(() => new THREE.Euler(), []);
    const titleTexture = useMemo(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 64;
        const context = canvas.getContext('2d');
        if (context) {
            context.font = 'bold 34px Tahoma, Arial, sans-serif';
            context.fillStyle = '#ffffff';
            context.textBaseline = 'middle';
            context.fillText('Y2K - Genuary \'27', 4, 33);
        }
        const title = new THREE.CanvasTexture(canvas);
        title.colorSpace = THREE.SRGBColorSpace;
        return title;
    }, []);
    const { depth, width, height, border, titleHeight, frameWidth, frameCenterY } =
        getWindowDimensions(camera, texture, falloffScale, size.width, size.height);
    const sideRailHeight = size.width <= MOBILE_BREAKPOINT ? height : height + titleHeight;
    const sideRailY = size.width <= MOBILE_BREAKPOINT ? 0 : frameCenterY;
    const headerY = height / 2 + titleHeight / 2;
    const buttonWidth = titleHeight * 0.72;
    const buttonHeight = titleHeight * 0.68;
    const buttonGap = border * 0.16;
    const closeX = frameWidth / 2 - border * 0.42 - buttonWidth / 2;
    const maxX = closeX - buttonWidth - buttonGap;
    const minX = maxX - buttonWidth - buttonGap;
    const titleStartX = -width / 2 + titleHeight * 0.8;
    const titleWidth = Math.max(0.1, minX - titleStartX - buttonWidth / 2);

    useEffect(() => () => titleTexture.dispose(), [titleTexture]);

    useFrame(({ clock }) => {
        if (!group.current) return;
        const eatMotion = getWindowEatMotion(
            clock.elapsedTime,
            eatPulse.current,
            eatScaleStrength,
        );
        const bob = Math.sin(clock.elapsedTime * 0.7) * 0.45;
        const depthWobble = getWindowDepthWobble(clock.elapsedTime);
        camera.getWorldDirection(direction);
        up.set(0, 1, 0).applyQuaternion(camera.quaternion);
        group.current.position
            .copy(camera.position)
            .addScaledVector(direction, depth - 0.28 + depthWobble)
            .addScaledVector(up, bob + eatMotion.bob);
        updateWindowOrientation(
            clock.elapsedTime,
            camera.quaternion,
            wobble,
            localOrientation,
            orientation,
            eatMotion,
        );
        group.current.quaternion.copy(orientation);
        group.current.scale.setScalar(1 + eatMotion.scale);
    });

    return (
        <group ref={group}>
            <mesh position={[-width / 2 - border / 2, sideRailY, 0.14]}>
                <boxGeometry args={[border, sideRailHeight, 0.22]} />
                <meshBasicMaterial color="#dedede" />
            </mesh>
            <mesh position={[width / 2 + border / 2, sideRailY, 0.14]}>
                <boxGeometry args={[border, sideRailHeight, 0.22]} />
                <meshBasicMaterial color="#55585d" />
            </mesh>
            <mesh position={[0, -height / 2 - border / 2, 0.14]}>
                <boxGeometry args={[frameWidth, border, 0.22]} />
                <meshBasicMaterial color="#676a6f" />
            </mesh>
            <mesh position={[0, height / 2 + titleHeight + border / 2, 0.14]}>
                <boxGeometry args={[frameWidth, border, 0.22]} />
                <meshBasicMaterial color="#eeeeee" />
            </mesh>
            <mesh position={[-width / 2 + border * 0.18, 0, 0.16]}>
                <boxGeometry args={[border * 0.36, height, 0.08]} />
                <meshBasicMaterial color="#f0f0f0" />
            </mesh>
            <mesh position={[width / 2 - border * 0.18, 0, 0.16]}>
                <boxGeometry args={[border * 0.36, height, 0.08]} />
                <meshBasicMaterial color="#47494d" />
            </mesh>
            <mesh position={[0, height / 2 - border * 0.18, 0.16]}>
                <boxGeometry args={[width, border * 0.36, 0.08]} />
                <meshBasicMaterial color="#f0f0f0" />
            </mesh>
            <mesh position={[0, -height / 2 + border * 0.18, 0.16]}>
                <boxGeometry args={[width, border * 0.36, 0.08]} />
                <meshBasicMaterial color="#47494d" />
            </mesh>
            <mesh position={[0, headerY, 0.14]}>
                <boxGeometry args={[frameWidth, titleHeight, 0.22]} />
                <meshBasicMaterial color="#1859b5" />
            </mesh>
            <mesh position={[0, headerY + titleHeight * 0.36, 0.255]}>
                <boxGeometry args={[frameWidth - border * 0.2, titleHeight * 0.22, 0.015]} />
                <meshBasicMaterial color="#5795e6" />
            </mesh>
            <mesh position={[-width / 2 + titleHeight * 0.38, headerY, 0.27]}>
                <boxGeometry args={[titleHeight * 0.24, titleHeight * 0.24, 0.025]} />
                <meshBasicMaterial color="#f0c431" />
            </mesh>
            <mesh position={[-width / 2 + titleHeight * 0.56, headerY, 0.29]}>
                <boxGeometry args={[titleHeight * 0.24, titleHeight * 0.24, 0.025]} />
                <meshBasicMaterial color="#42a5f5" />
            </mesh>
            <mesh position={[-width / 2 + titleHeight * 0.38, headerY + titleHeight * 0.2, 0.29]}>
                <boxGeometry args={[titleHeight * 0.24, titleHeight * 0.24, 0.025]} />
                <meshBasicMaterial color="#64c451" />
            </mesh>
            <mesh position={[-width / 2 + titleHeight * 0.56, headerY + titleHeight * 0.2, 0.31]}>
                <boxGeometry args={[titleHeight * 0.24, titleHeight * 0.24, 0.025]} />
                <meshBasicMaterial color="#e84b3c" />
            </mesh>
            <mesh position={[titleStartX + titleWidth / 2, headerY, 0.28]}>
                <planeGeometry args={[titleWidth, titleHeight * 0.72]} />
                <meshBasicMaterial map={titleTexture} transparent toneMapped={false} />
            </mesh>
            {[minX, maxX, closeX].map((x, index) => (
                <mesh key={x} position={[x, headerY, 0.27]}>
                    <boxGeometry args={[buttonWidth, buttonHeight, 0.1]} />
                    <meshBasicMaterial color={index === 2 ? '#c33131' : '#9eb4d2'} />
                </mesh>
            ))}
            <mesh position={[minX, headerY - buttonHeight * 0.16, 0.33]}>
                <boxGeometry args={[buttonWidth * 0.34, buttonHeight * 0.07, 0.02]} />
                <meshBasicMaterial color="#ffffff" />
            </mesh>
            {[[-0.13, 0], [0.13, 0], [-0.13, 0.26], [0.13, 0.26]].map(([x, y], index) => (
                <mesh
                    key={index}
                    position={[
                        maxX + x * buttonWidth,
                        headerY + y * buttonHeight - buttonHeight * 0.13,
                        0.34,
                    ]}
                >
                    <boxGeometry args={[buttonWidth * 0.28, buttonHeight * 0.07, 0.02]} />
                    <meshBasicMaterial color="#ffffff" />
                </mesh>
            ))}
            <mesh position={[closeX, headerY, 0.34]} rotation={[0, 0, Math.PI / 4]}>
                <boxGeometry args={[buttonWidth * 0.5, buttonHeight * 0.07, 0.02]} />
                <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[closeX, headerY, 0.34]} rotation={[0, 0, -Math.PI / 4]}>
                <boxGeometry args={[buttonWidth * 0.5, buttonHeight * 0.07, 0.02]} />
                <meshBasicMaterial color="#ffffff" />
            </mesh>
        </group>
    );
}

type FiberLine = {
    angle: number;
    color: THREE.Color;
    distance: number;
    length: number;
    speed: number;
};

const INTERNET_LINE_COLORS = ['#168bff', '#28d7cc', '#31b875', '#48c7ff', '#75f0b0'];

function FiberSpeedLines({
    scene,
    texture,
    falloffScale,
}: {
    scene: THREE.Scene;
    texture: THREE.Texture;
    falloffScale: number;
}) {
    const { camera } = useThree();
    const geometry = useMemo(() => {
        const positions = new Float32Array(INTERNET_LINE_COUNT * 18);
        const colors = new Float32Array(INTERNET_LINE_COUNT * 18);
        const positionAttribute = new THREE.BufferAttribute(positions, 3);
        positionAttribute.setUsage(THREE.DynamicDrawUsage);
        const lineGeometry = new THREE.BufferGeometry();
        lineGeometry.setAttribute('position', positionAttribute);
        lineGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        return lineGeometry;
    }, []);
    const lines = useMemo<FiberLine[]>(
        () => Array.from({ length: INTERNET_LINE_COUNT }, () => ({
            angle: Math.random() * Math.PI * 2,
            color: new THREE.Color(
                INTERNET_LINE_COLORS[Math.floor(Math.random() * INTERNET_LINE_COLORS.length)],
            ),
            distance: Math.random() * (INTERNET_LINE_DEPTH + 20),
            length: 5 + Math.random() * 13,
            speed: 28 + Math.random() * 30,
        })),
        [],
    );
    const material = useMemo(
        () => new THREE.MeshBasicMaterial({
            color: '#ffffff',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            toneMapped: false,
            vertexColors: true,
        }),
        [],
    );
    const mesh = useMemo(() => {
        const streaks = new THREE.Mesh(geometry, material);
        streaks.frustumCulled = false;
        return streaks;
    }, [geometry, material]);
    const localPoint = useMemo(() => new THREE.Vector3(), []);

    useEffect(() => {
        scene.add(mesh);
        return () => {
            scene.remove(mesh);
            geometry.dispose();
            material.dispose();
        };
    }, [geometry, material, mesh, scene]);

    useFrame((_, delta) => {
        camera.updateMatrixWorld();
        const positions = geometry.attributes.position.array as Float32Array;
        const perspectiveCamera = camera instanceof THREE.PerspectiveCamera ? camera : null;
        const halfFov = THREE.MathUtils.degToRad((perspectiveCamera?.fov ?? 90) / 2);
        const tubeRadius = Math.tan(halfFov)
            * (falloffScale + 20)
            * 0.42
            * Math.max(1, getTextureAspect(texture))
            * 1.45;

        lines.forEach((line, index) => {
            line.distance -= line.speed * delta;
            if (line.distance < -line.length) {
                line.distance = INTERNET_LINE_DEPTH + Math.random() * 30;
            }

            const approach = 1 - THREE.MathUtils.clamp(
                line.distance / INTERNET_LINE_DEPTH,
                0,
                1,
            );
            const cosine = Math.cos(line.angle);
            const sine = Math.sin(line.angle);
            const halfThickness = 0.08 + approach * 0.14;
            const halfTrailLength = line.length / 2;
            const nearDepth = line.distance - halfTrailLength;
            const farDepth = line.distance + halfTrailLength;
            const nearZ = -nearDepth;
            const farZ = -farDepth;
            const offset = index * 18;
            const colors = geometry.attributes.color.array as Float32Array;
            for (let vertexIndex = 0; vertexIndex < 6; vertexIndex += 1) {
                const colorOffset = offset + vertexIndex * 3;
                colors[colorOffset] = line.color.r;
                colors[colorOffset + 1] = line.color.g;
                colors[colorOffset + 2] = line.color.b;
            }
            const vertices = [
                [tubeRadius * cosine - sine * halfThickness, tubeRadius * sine + cosine * halfThickness, nearZ],
                [tubeRadius * cosine + sine * halfThickness, tubeRadius * sine - cosine * halfThickness, nearZ],
                [tubeRadius * cosine - sine * halfThickness, tubeRadius * sine + cosine * halfThickness, farZ],
                [tubeRadius * cosine - sine * halfThickness, tubeRadius * sine + cosine * halfThickness, farZ],
                [tubeRadius * cosine + sine * halfThickness, tubeRadius * sine - cosine * halfThickness, nearZ],
                [tubeRadius * cosine + sine * halfThickness, tubeRadius * sine - cosine * halfThickness, farZ],
            ];

            vertices.forEach(([x, y, z], vertexIndex) => {
                localPoint.set(x, y, z);
                camera.localToWorld(localPoint);
                const vertexOffset = offset + vertexIndex * 3;
                positions[vertexOffset] = localPoint.x;
                positions[vertexOffset + 1] = localPoint.y;
                positions[vertexOffset + 2] = localPoint.z;
            });
        });
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
    });

    return null;
}

function LogoParticleBatch({
    texture,
    particles,
    settings,
    eatPulse,
}: {
    texture: THREE.Texture;
    particles: TunnelParticle[];
    settings: TunnelSettings;
    eatPulse: EatPulseRef;
}) {
    const mesh = useRef<THREE.InstancedMesh>(null);
    const hasStarted = useRef(false);
    const dummy = useMemo(() => new THREE.Object3D(), []);
    const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
    const material = useMemo(
        () => new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false,
        }),
        [texture],
    );
    const aspect = getTextureAspect(texture);

    useFrame(({ clock }, delta) => {
        if (!mesh.current) return;
        const falloffStart = -settings.falloffScale;
        const fadeRange = settings.falloffScale * 0.2;
        const travelDistance = SPAWN_DEPTH + settings.falloffScale;

        particles.forEach((particle, index) => {
            particle.z -= settings.particleSpeed * particle.speedScale * delta;
            if (particle.z < falloffStart) {
                particle.z = SPAWN_DEPTH + Math.random() * 3;
                if (hasStarted.current) {
                    eatPulse.current = clock.elapsedTime;
                }
            }

            const depthProgress = (SPAWN_DEPTH - particle.z) / travelDistance;
            const angle = particle.angle
                + particle.branch * Math.PI / 2
                + Math.PI / 4
                + depthProgress * Math.PI * 3
                + clock.elapsedTime * 0.2;
            const radius = Math.max(
                0.1,
                settings.spiralSize + particle.radiusOffset * settings.spiralWidth,
            );
            const fade = THREE.MathUtils.smoothstep(
                particle.z,
                falloffStart,
                falloffStart + fadeRange,
            );
            const scale = particle.size * fade;
            const perspectiveScale = 1 + (1 - depthProgress) * 2.5;

            dummy.position.set(
                Math.cos(angle) * radius,
                Math.sin(angle) * radius,
                particle.z,
            );
            dummy.rotation.set(0, 0, particle.rotation + clock.elapsedTime * 0.25);
            dummy.scale.set(scale * perspectiveScale * aspect, scale * perspectiveScale, 1);
            dummy.updateMatrix();
            mesh.current.setMatrixAt(index, dummy.matrix);
        });

        hasStarted.current = true;
        mesh.current.instanceMatrix.needsUpdate = true;
    });

    return (
        <instancedMesh
            ref={mesh}
            args={[geometry, material, particles.length]}
            frustumCulled={false}
        />
    );
}

function BackgroundGlitch({
    texture,
    bsodTexture,
    recycleTexture,
    alertTexture,
    criticalTexture,
    eyeVerticalPosition,
    mouthVerticalPosition,
    eatPulse,
    eatScaleStrength,
    eatFaceScaleMultiplier,
    falloffScale,
    speedLineScene,
}: {
    texture: THREE.Texture;
    bsodTexture: THREE.Texture;
    recycleTexture: THREE.Texture;
    alertTexture: THREE.Texture;
    criticalTexture: THREE.Texture;
    eyeVerticalPosition: number;
    mouthVerticalPosition: number;
    eatPulse: EatPulseRef;
    eatScaleStrength: number;
    eatFaceScaleMultiplier: number;
    falloffScale: number;
    speedLineScene: THREE.Scene;
}) {
    const { camera, gl, scene: particleScene, size } = useThree();
    const direction = useMemo(() => new THREE.Vector3(), []);
    const up = useMemo(() => new THREE.Vector3(), []);
    const orientation = useMemo(() => new THREE.Quaternion(), []);
    const localOrientation = useMemo(() => new THREE.Quaternion(), []);
    const wobble = useMemo(() => new THREE.Euler(), []);
    const bsodFlash = useRef({
        nextChange: 2.5 + Math.random() * 2.5,
        remaining: 0,
        visible: false,
    });
    const backgroundScene = useMemo(() => {
        const background = new THREE.Scene();
        background.background = new THREE.Color('#000000');
        return background;
    }, []);
    const tunnelMaterial = useMemo(
        () =>
            new THREE.ShaderMaterial({
                uniforms: {
                    uResolution: { value: new THREE.Vector2(1, 1) },
                    uTime: { value: 0 },
                },
                vertexShader: `
                    varying vec2 vUv;
                    void main() {
                        vUv = uv;
                        gl_Position = vec4(position.xy, 1.0, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform vec2 uResolution;
                    uniform float uTime;
                    varying vec2 vUv;

                    void main() {
                        vec2 point = (vUv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
                        float radius = length(point);
                        float angle = atan(point.y, point.x);
                        float depth = 1.6 / (radius + 0.075);

                        float ringPhase = abs(fract(depth * 0.42 + uTime * 0.22) - 0.5);
                        float ring = 1.0 - smoothstep(0.012, 0.055, ringPhase);
                        float ribWave = cos(angle * 8.0 + depth * 0.18);
                        float ribs = smoothstep(0.91, 0.99, ribWave);
                        float panelWave = cos(angle * 4.0 - depth * 0.055);
                        float panels = 0.5 + 0.5 * panelWave;
                        float attenuation = 1.0 / (1.0 + depth * 0.045);
                        float wallLight = 0.25 + 0.25 * panels + ring * 0.24 + ribs * 0.18;

                        vec3 deepBlue = vec3(0.006, 0.014, 0.038);
                        vec3 cavernBlue = vec3(0.024, 0.068, 0.15);
                        vec3 color = mix(deepBlue, cavernBlue, attenuation * wallLight);
                        color += vec3(0.018, 0.052, 0.13) * (ring * 0.85 + ribs * 0.45);
                        color *= 0.72 + 0.28 * smoothstep(0.0, 0.7, radius);

                        gl_FragColor = vec4(sqrt(clamp(color, 0.0, 1.0)), 1.0);
                    }
                `,
                depthTest: false,
                depthWrite: false,
                toneMapped: false,
            }),
        [],
    );
    const tunnelMesh = useMemo(() => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), tunnelMaterial);
        mesh.renderOrder = -200;
        mesh.frustumCulled = false;
        return mesh;
    }, [tunnelMaterial]);
    const blissMesh = useMemo(() => {
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshBasicMaterial({
                map: texture,
                depthTest: false,
                depthWrite: false,
                toneMapped: false,
            }),
        );
        mesh.renderOrder = -100;
        mesh.frustumCulled = false;
        return mesh;
    }, [texture]);
    const faceMeshes = useMemo(() => {
        const group = new THREE.Group();
        const createIcon = (iconTexture: THREE.Texture) => {
            const mesh = new THREE.Mesh(
                new THREE.PlaneGeometry(1, 1),
                new THREE.MeshBasicMaterial({
                    map: iconTexture,
                    transparent: true,
                    depthWrite: false,
                    toneMapped: false,
                }),
            );
            mesh.renderOrder = -99;
            group.add(mesh);
            return mesh;
        };
        return {
            group,
            leftEye: createIcon(recycleTexture),
            rightEye: createIcon(recycleTexture),
            mouth: createIcon(criticalTexture),
        };
    }, [criticalTexture, recycleTexture]);
    const blissOccluder = useMemo(() => {
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshBasicMaterial({
                colorWrite: false,
                depthTest: true,
                depthWrite: true,
                side: THREE.DoubleSide,
            }),
        );
        mesh.renderOrder = -100;
        mesh.frustumCulled = false;
        return mesh;
    }, []);
    const composer = useMemo(() => new EffectComposer(gl), [gl]);
    const speedLineComposer = useMemo(() => new EffectComposer(gl), [gl]);
    const bloomPass = useMemo(
        () => new UnrealBloomPass(new THREE.Vector2(1, 1), 1.2, 0.8, 0.12),
        [],
    );
    const overlay = useMemo(() => {
        const material = new THREE.ShaderMaterial({
            uniforms: { tBloom: { value: null } },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = vec4(position.xy, 0.0, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D tBloom;
                varying vec2 vUv;
                void main() {
                    vec3 glow = texture2D(tBloom, vUv).rgb;
                    float alpha = max(max(glow.r, glow.g), glow.b);
                    gl_FragColor = vec4(glow, alpha);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
        });
        const scene = new THREE.Scene();
        scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
        return {
            scene,
            camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
            material,
        };
    }, []);

    useEffect(() => {
        backgroundScene.add(tunnelMesh);
        backgroundScene.add(blissMesh);
        backgroundScene.add(faceMeshes.group);
        speedLineScene.add(blissOccluder);
        const backgroundPass = new RenderPass(backgroundScene, camera);
        const glitchPass = new GlitchPass();
        const speedLinePass = new RenderPass(speedLineScene, camera);
        composer.addPass(backgroundPass);
        composer.addPass(glitchPass);
        speedLineComposer.addPass(speedLinePass);
        speedLineComposer.addPass(bloomPass);
        speedLineComposer.renderToScreen = false;
        composer.setPixelRatio(gl.getPixelRatio());
        speedLineComposer.setPixelRatio(gl.getPixelRatio());

        return () => {
            backgroundScene.remove(tunnelMesh);
            backgroundScene.remove(blissMesh);
            backgroundScene.remove(faceMeshes.group);
            speedLineScene.remove(blissOccluder);
            composer.removePass(backgroundPass);
            composer.removePass(glitchPass);
            speedLineComposer.removePass(speedLinePass);
            speedLineComposer.removePass(bloomPass);
            glitchPass.material.dispose();
            glitchPass.uniforms.tDisp.value.dispose();
            glitchPass.fsQuad.dispose();
            composer.dispose();
            bloomPass.dispose();
            speedLineComposer.dispose();
            blissMesh.geometry.dispose();
            (blissMesh.material as THREE.Material).dispose();
            tunnelMesh.geometry.dispose();
            tunnelMaterial.dispose();
            [faceMeshes.leftEye, faceMeshes.rightEye, faceMeshes.mouth].forEach((mesh) => {
                mesh.geometry.dispose();
                (mesh.material as THREE.Material).dispose();
            });
            blissOccluder.geometry.dispose();
            (blissOccluder.material as THREE.Material).dispose();
            overlay.scene.children.forEach((child) => {
                if (child instanceof THREE.Mesh) child.geometry.dispose();
            });
            overlay.material.dispose();
        };
    }, [
        backgroundScene,
        blissMesh,
        blissOccluder,
        bloomPass,
        camera,
        composer,
        faceMeshes,
        gl,
        overlay,
        speedLineComposer,
        speedLineScene,
        tunnelMaterial,
        tunnelMesh,
    ]);

    useEffect(() => {
        composer.setSize(size.width, size.height);
        speedLineComposer.setSize(size.width, size.height);
        tunnelMaterial.uniforms.uResolution.value.set(size.width, size.height);
    }, [composer, size.height, size.width, speedLineComposer, tunnelMaterial]);

    useFrame(({ clock }, delta) => {
        const previousAutoClear = gl.autoClear;
        gl.autoClear = false;
        try {
            tunnelMaterial.uniforms.uTime.value = clock.elapsedTime;
            const eatMotion = getWindowEatMotion(
                clock.elapsedTime,
                eatPulse.current,
                eatScaleStrength,
            );
            const flash = bsodFlash.current;
            if (clock.elapsedTime >= flash.nextChange) {
                if (flash.remaining === 0) {
                    flash.remaining = 2 + Math.floor(Math.random() * 4);
                    flash.visible = true;
                    flash.nextChange = clock.elapsedTime + 0.08 + Math.random() * 0.12;
                } else if (flash.visible) {
                    flash.visible = false;
                    flash.remaining -= 1;
                    flash.nextChange = flash.remaining > 0
                        ? clock.elapsedTime + 0.1 + Math.random() * 0.18
                        : clock.elapsedTime + 2.5 + Math.random() * 2.5;
                } else {
                    flash.visible = true;
                    flash.nextChange = clock.elapsedTime + (
                        flash.remaining === 1
                            ? 1.5
                            : 0.08 + Math.random() * 0.12
                    );
                }
            }
            const backgroundMaterial = blissMesh.material as THREE.MeshBasicMaterial;
            const backgroundTexture = flash.visible ? bsodTexture : texture;
            if (backgroundMaterial.map !== backgroundTexture) {
                backgroundMaterial.map = backgroundTexture;
            }
            const eyeTexture = flash.visible ? alertTexture : recycleTexture;
            const leftEyeMaterial = faceMeshes.leftEye.material as THREE.MeshBasicMaterial;
            const rightEyeMaterial = faceMeshes.rightEye.material as THREE.MeshBasicMaterial;
            if (leftEyeMaterial.map !== eyeTexture) {
                leftEyeMaterial.map = eyeTexture;
            }
            if (rightEyeMaterial.map !== eyeTexture) {
                rightEyeMaterial.map = eyeTexture;
            }
            const dimensions = getWindowDimensions(
                camera,
                texture,
                falloffScale,
                size.width,
                size.height,
            );
            const bob = Math.sin(clock.elapsedTime * 0.7) * 0.45;
            const depthWobble = getWindowDepthWobble(clock.elapsedTime);
            camera.getWorldDirection(direction);
            up.set(0, 1, 0).applyQuaternion(camera.quaternion);
            updateWindowOrientation(
                clock.elapsedTime,
                camera.quaternion,
                wobble,
                localOrientation,
                orientation,
                eatMotion,
            );
            blissMesh.position
                .copy(camera.position)
                .addScaledVector(direction, dimensions.depth + depthWobble)
                .addScaledVector(up, bob + eatMotion.bob);
            blissMesh.quaternion.copy(orientation);
            blissMesh.scale.set(
                dimensions.width * (1 + eatMotion.scale),
                dimensions.height * (1 + eatMotion.scale),
                1,
            );
            blissMesh.updateMatrixWorld();
            faceMeshes.group.position.copy(blissMesh.position);
            faceMeshes.group.quaternion.copy(orientation);
            faceMeshes.group.scale.setScalar(
                1 + eatMotion.scale * eatFaceScaleMultiplier,
            );
            faceMeshes.leftEye.position.set(
                -dimensions.width * 0.23,
                dimensions.height * eyeVerticalPosition,
                0.02,
            );
            faceMeshes.rightEye.position.set(
                dimensions.width * 0.23,
                dimensions.height * eyeVerticalPosition,
                0.02,
            );
            const eyeWidth = dimensions.width * 0.17;
            faceMeshes.leftEye.scale.set(
                eyeWidth,
                eyeWidth / getTextureAspect(recycleTexture),
                1,
            );
            faceMeshes.rightEye.scale.copy(faceMeshes.leftEye.scale);
            faceMeshes.mouth.position.set(
                0,
                dimensions.height * mouthVerticalPosition,
                0.02,
            );
            const mouthWidth = dimensions.width * 0.23;
            faceMeshes.mouth.scale.set(
                mouthWidth,
                mouthWidth / getTextureAspect(criticalTexture),
                1,
            );
            faceMeshes.group.updateMatrixWorld();
            blissOccluder.position
                .copy(camera.position)
                .addScaledVector(direction, dimensions.depth - 0.12 + depthWobble)
                .addScaledVector(up, bob + eatMotion.bob + dimensions.titleHeight / 2);
            blissOccluder.quaternion.copy(orientation);
            blissOccluder.scale.set(
                dimensions.frameWidth * (1 + eatMotion.scale),
                dimensions.frameHeight * (1 + eatMotion.scale),
                1,
            );
            blissOccluder.updateMatrixWorld();

            gl.clear();
            composer.render(delta);
            speedLineComposer.render(delta);
            overlay.material.uniforms.tBloom.value = speedLineComposer.readBuffer.texture;
            gl.clearDepth();
            gl.render(overlay.scene, overlay.camera);
            gl.clearDepth();
            gl.render(particleScene, camera);
        } finally {
            gl.autoClear = previousAutoClear;
        }
    }, 1);

    return null;
}

const Day2Project = () => {
    const { camera, scene } = useThree();
    const eatPulse = useRef(Number.NEGATIVE_INFINITY);
    const speedLineScene = useMemo(() => {
        const lineScene = new THREE.Scene();
        lineScene.background = new THREE.Color('#000000');
        return lineScene;
    }, []);
    const [settings, setSettings] = useState<TunnelSettings>({
        spiralSize: 1.8,
        spiralWidth: 0.2,
        falloffScale: 18,
        particleSpeed: 3.5,
        particleAmount: 600,
        eyeVerticalPosition: 0.3,
        mouthVerticalPosition: 0,
        eatScaleStrength: 0.14,
        eatFaceScaleMultiplier: 1.7,
    });
    const textures = useLoader(THREE.TextureLoader, [
        ...LOGO_IMAGE_PATHS,
        BLISS_IMAGE_PATH,
        BSOD_IMAGE_PATH,
    ]);
    const [criticalFaceTexture, recycleFaceTexture, alertFaceTexture] = useLoader(
        THREE.TextureLoader,
        [
            LOGO_IMAGE_PATHS[CRITICAL_LOGO_INDEX],
            LOGO_IMAGE_PATHS[RECYCLE_LOGO_INDEX],
            LOGO_IMAGE_PATHS[ALERT_LOGO_INDEX],
        ],
    );
    const logoTextures = useMemo(
        () => textures.slice(0, LOGO_IMAGE_PATHS.length),
        [textures],
    );
    const blissTexture = textures[LOGO_IMAGE_PATHS.length];
    const bsodTexture = textures[LOGO_IMAGE_PATHS.length + 1];
    const particleGroups = useMemo(
        () => createParticleGroups(
            settings.particleAmount,
            logoTextures.length,
            [CRITICAL_LOGO_INDEX],
        ),
        [logoTextures.length, settings.particleAmount],
    );

    useEffect(() => {
        [...textures, criticalFaceTexture, recycleFaceTexture, alertFaceTexture].forEach((texture) => {
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.needsUpdate = true;
        });
    }, [alertFaceTexture, criticalFaceTexture, recycleFaceTexture, textures]);

    useEffect(() => {
        const previousPosition = camera.position.clone();
        const previousQuaternion = camera.quaternion.clone();
        const previousBackground = scene.background;
        const perspectiveCamera = camera instanceof THREE.PerspectiveCamera ? camera : null;
        const previousFov = perspectiveCamera?.fov;
        const previousNear = perspectiveCamera?.near;
        const previousFar = perspectiveCamera?.far;

        camera.position.set(0, 0, 0);
        camera.lookAt(0, 0, -1);
        scene.background = null;
        if (perspectiveCamera) {
            perspectiveCamera.fov = 100;
            perspectiveCamera.near = 0.1;
            perspectiveCamera.far = 160;
            perspectiveCamera.updateProjectionMatrix();
        }

        return () => {
            camera.position.copy(previousPosition);
            camera.quaternion.copy(previousQuaternion);
            scene.background = previousBackground;
            if (
                perspectiveCamera
                && previousFov !== undefined
                && previousNear !== undefined
                && previousFar !== undefined
            ) {
                perspectiveCamera.fov = previousFov;
                perspectiveCamera.near = previousNear;
                perspectiveCamera.far = previousFar;
                perspectiveCamera.updateProjectionMatrix();
            }
        };
    }, [camera]);

    useEffect(() => {
        const gui = new GUI();
        gui.hide();
        const controls: TunnelSettings = { ...settings };
        gui.add(controls, 'spiralSize', 1, 12, 0.1)
            .name('Spiral size')
            .onChange((spiralSize: number) => {
                setSettings((current) => ({ ...current, spiralSize }));
            });
        gui.add(controls, 'spiralWidth', 0.1, 6, 0.1)
            .name('Spiral width')
            .onChange((spiralWidth: number) => {
                setSettings((current) => ({ ...current, spiralWidth }));
            });
        gui.add(controls, 'falloffScale', 12, 70, 1)
            .name('Falloff scale')
            .onChange((falloffScale: number) => {
                setSettings((current) => ({ ...current, falloffScale }));
            });
        gui.add(controls, 'particleSpeed', 0.5, 24, 0.5)
            .name('Particle speed')
            .onChange((particleSpeed: number) => {
                setSettings((current) => ({ ...current, particleSpeed }));
            });
        gui.add(controls, 'particleAmount', 40, 600, 10)
            .name('Particle amount')
            .onChange((particleAmount: number) => {
                setSettings((current) => ({ ...current, particleAmount }));
            });
        gui.add(controls, 'eyeVerticalPosition', -0.2, 0.45, 0.01)
            .name('Eye vertical position')
            .onChange((eyeVerticalPosition: number) => {
                setSettings((current) => ({ ...current, eyeVerticalPosition }));
            });
        gui.add(controls, 'mouthVerticalPosition', -0.45, 0.15, 0.01)
            .name('Mouth vertical position')
            .onChange((mouthVerticalPosition: number) => {
                setSettings((current) => ({ ...current, mouthVerticalPosition }));
            });
        gui.add(controls, 'eatScaleStrength', 0, 0.5, 0.01)
            .name('Eat scale strength')
            .onChange((eatScaleStrength: number) => {
                setSettings((current) => ({ ...current, eatScaleStrength }));
            });
        gui.add(controls, 'eatFaceScaleMultiplier', 0, 4, 0.1)
            .name('Face scale multiplier')
            .onChange((eatFaceScaleMultiplier: number) => {
                setSettings((current) => ({ ...current, eatFaceScaleMultiplier }));
            });

        const toggleGUIVisibility = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() === 'h') {
                gui.domElement.style.display = gui.domElement.style.display === 'none' ? '' : 'none';
            }
        };
        window.addEventListener('keydown', toggleGUIVisibility);

        return () => {
            window.removeEventListener('keydown', toggleGUIVisibility);
            gui.destroy();
        };
    }, []);

    return (
        <>
            <FiberSpeedLines
                scene={speedLineScene}
                texture={blissTexture}
                falloffScale={settings.falloffScale}
            />
            {particleGroups.map((particles, index) =>
                particles.length > 0 ? (
                    <LogoParticleBatch
                        key={LOGO_IMAGE_PATHS[index]}
                        texture={logoTextures[index]}
                        particles={particles}
                        settings={settings}
                        eatPulse={eatPulse}
                    />
                ) : null,
            )}
            <BlissWindowFrame
                texture={blissTexture}
                falloffScale={settings.falloffScale}
                eatPulse={eatPulse}
                eatScaleStrength={settings.eatScaleStrength}
            />
            <BackgroundGlitch
                texture={blissTexture}
                bsodTexture={bsodTexture}
                recycleTexture={recycleFaceTexture}
                alertTexture={alertFaceTexture}
                criticalTexture={criticalFaceTexture}
                eyeVerticalPosition={settings.eyeVerticalPosition}
                mouthVerticalPosition={settings.mouthVerticalPosition}
                eatPulse={eatPulse}
                eatScaleStrength={settings.eatScaleStrength}
                eatFaceScaleMultiplier={settings.eatFaceScaleMultiplier}
                falloffScale={settings.falloffScale}
                speedLineScene={speedLineScene}
            />
            <CompletedSketch day={2} />
            <PromptHint prompt="Y2K." hint="" />
        </>
    );
};

export default Day2Project;
