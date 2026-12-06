import * as THREE from 'three';
import { GIFT_BLESSINGS } from '../config/themes';

export interface GiftObject {
  group: THREE.Group;
  blessing: string;
  baseY: number;
  baseRotY: number;
  bouncePos: number;
  bounceVel: number;
  jiggle: number;
}

export class WinterStage {
  public readonly group = new THREE.Group();
  public readonly gifts: GiftObject[] = [];
  public readonly giftHitTargets: THREE.Object3D[] = [];

  private readonly glintMaterial: THREE.ShaderMaterial;

  constructor() {
    this.buildSnowMeadow();
    this.glintMaterial = this.buildSnowGlints();
    this.buildIceRing();
    this.buildGiftCluster();
  }

  private buildSnowMeadow(): void {
    const geo = new THREE.CircleGeometry(15.5, 96);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const mound = Math.exp(-(r * r) / 14.5) * 0.42;
      const drift =
        Math.sin(x * 0.55) * Math.cos(z * 0.5) * 0.08 * Math.min(1, r / 3.5);
      const rim = Math.max(0, (r - 11.5) * 0.06);
      pos.setY(i, mound + drift - rim * 0.3);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#86a2cb'),
      roughness: 0.88,
      metalness: 0.03,
    });
    const meadow = new THREE.Mesh(geo, mat);
    meadow.receiveShadow = true;
    this.group.add(meadow);
  }

  private buildSnowGlints(): THREE.ShaderMaterial {
    const count = 480;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = 0.9 + Math.sqrt(Math.random()) * 9.5;
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const mound = Math.exp(-(r * r) / 14.5) * 0.42;
      const drift =
        Math.sin(x * 0.55) * Math.cos(z * 0.5) * 0.08 * Math.min(1, r / 3.5);

      positions[i * 3] = x;
      positions[i * 3 + 1] = mound + drift + 0.025;
      positions[i * 3 + 2] = z;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vSpark;
        void main() {
          float s = sin(uTime * 2.4 + aPhase) * cos(uTime * 1.3 - aPhase * 0.7);
          vSpark = pow(max(0.0, s), 6.0);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (2.2 + vSpark * 4.5) * uPixelRatio * (14.0 / -mvPos.z);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vSpark;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float alpha = pow(1.0 - d * 2.0, 2.2) * (0.15 + vSpark * 0.95);
          gl_FragColor = vec4(vec3(0.88, 0.95, 1.0), alpha);
        }
      `,
    });

    const points = new THREE.Points(geo, mat);
    this.group.add(points);
    return mat;
  }

  private buildIceRing(): void {
    const ringGeo = new THREE.RingGeometry(10.8, 34, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0f2342'),
      roughness: 0.16,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
      transparent: true,
      opacity: 0.85,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.14;
    this.group.add(ring);
  }

  private buildGiftCluster(): void {
    const specs: {
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      rotY: number;
      boxColor: string;
      ribbonColor: string;
    }[] = [
      { x: 1.45, z: 1.55, w: 0.62, h: 0.46, d: 0.58, rotY: 0.35, boxColor: '#b91c2e', ribbonColor: '#f5cc74' },
      { x: 2.05, z: 0.92, w: 0.46, h: 0.36, d: 0.44, rotY: -0.45, boxColor: '#f2e8d8', ribbonColor: '#c92a3d' },
      { x: -1.65, z: 1.38, w: 0.58, h: 0.54, d: 0.52, rotY: -0.28, boxColor: '#1d4ed8', ribbonColor: '#e2e8f0' },
      { x: -1.12, z: 1.95, w: 0.42, h: 0.32, d: 0.42, rotY: 0.62, boxColor: '#0f766e', ribbonColor: '#f6c86e' },
      { x: 0.25, z: 2.15, w: 0.52, h: 0.38, d: 0.48, rotY: 0.12, boxColor: '#9f1239', ribbonColor: '#fde68a' },
      { x: -2.02, z: -0.68, w: 0.56, h: 0.48, d: 0.54, rotY: 0.84, boxColor: '#d97706', ribbonColor: '#fffbeb' },
      { x: 1.88, z: -1.18, w: 0.54, h: 0.42, d: 0.5, rotY: -0.72, boxColor: '#312e81', ribbonColor: '#f6c86e' },
      { x: -0.42, z: -2.05, w: 0.6, h: 0.44, d: 0.52, rotY: 0.4, boxColor: '#be185d', ribbonColor: '#f8fafc' },
      { x: 0.88, z: -1.85, w: 0.44, h: 0.34, d: 0.44, rotY: -0.25, boxColor: '#047857', ribbonColor: '#fde047' },
    ];

    specs.forEach((spec, idx) => {
      const giftGroup = new THREE.Group();
      const r = Math.hypot(spec.x, spec.z);
      const groundY = Math.exp(-(r * r) / 14.5) * 0.42;

      const boxMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.boxColor),
        roughness: 0.36,
        metalness: 0.08,
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.ribbonColor),
        roughness: 0.22,
        metalness: 0.78,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h, spec.d), boxMat);
      body.position.y = spec.h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      giftGroup.add(body);

      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w * 1.05, spec.h * 0.2, spec.d * 1.05),
        boxMat
      );
      lid.position.y = spec.h * 0.94;
      giftGroup.add(lid);

      const ribbonX = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w * 1.06, spec.h * 1.05, spec.d * 0.16),
        ribbonMat
      );
      ribbonX.position.y = spec.h * 0.52;
      giftGroup.add(ribbonX);

      const ribbonZ = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w * 0.16, spec.h * 1.05, spec.d * 1.06),
        ribbonMat
      );
      ribbonZ.position.y = spec.h * 0.52;
      giftGroup.add(ribbonZ);

      // Sculpted dual-loop bow on top
      const bowGeo = new THREE.TorusGeometry(spec.w * 0.14, spec.w * 0.036, 10, 20);
      const loopL = new THREE.Mesh(bowGeo, ribbonMat);
      loopL.position.set(-spec.w * 0.1, spec.h * 1.09, 0);
      loopL.rotation.set(0.35, 0.2, 0.55);
      giftGroup.add(loopL);

      const loopR = new THREE.Mesh(bowGeo, ribbonMat);
      loopR.position.set(spec.w * 0.1, spec.h * 1.09, 0);
      loopR.rotation.set(-0.35, -0.2, -0.55);
      giftGroup.add(loopR);

      giftGroup.position.set(spec.x, groundY - 0.02, spec.z);
      giftGroup.rotation.y = spec.rotY;

      const giftRecord: GiftObject = {
        group: giftGroup,
        blessing: GIFT_BLESSINGS[idx % GIFT_BLESSINGS.length],
        baseY: groundY - 0.02,
        baseRotY: spec.rotY,
        bouncePos: 0,
        bounceVel: 0,
        jiggle: 0,
      };

      giftGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.interactiveType = 'gift';
          child.userData.giftRef = giftRecord;
          this.giftHitTargets.push(child);
        }
      });

      this.gifts.push(giftRecord);
      this.group.add(giftGroup);
    });
  }

  public bounceGift(gift: GiftObject): THREE.Vector3 {
    gift.bounceVel = 3.2;
    gift.jiggle = 1.0;
    const pos = new THREE.Vector3();
    gift.group.getWorldPosition(pos);
    pos.y += 0.45;
    return pos;
  }

  public update(elapsed: number, dt: number): void {
    this.glintMaterial.uniforms.uTime.value = elapsed;

    for (const gift of this.gifts) {
      if (Math.abs(gift.bouncePos) > 0.0005 || Math.abs(gift.bounceVel) > 0.0005) {
        gift.bounceVel -= 38.0 * dt;
        gift.bouncePos += gift.bounceVel * dt;
        if (gift.bouncePos < 0) {
          gift.bouncePos = 0;
          gift.bounceVel = Math.abs(gift.bounceVel) > 0.5 ? -gift.bounceVel * 0.42 : 0;
        }
        gift.group.position.y = gift.baseY + gift.bouncePos;
      }

      if (gift.jiggle > 0.001) {
        gift.jiggle *= Math.pow(0.06, dt);
        gift.group.rotation.z = Math.sin(elapsed * 26) * 0.1 * gift.jiggle;
        gift.group.rotation.y = gift.baseRotY + Math.cos(elapsed * 22) * 0.12 * gift.jiggle;
      } else {
        gift.group.rotation.z = 0;
        gift.group.rotation.y = gift.baseRotY;
      }
    }
  }
}
