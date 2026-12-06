import * as THREE from 'three';
import {
  BOX_OBSTACLES,
  CIRCLE_OBSTACLES,
  WALKABLE_MAX_RADIUS,
} from '../config/worldLayout';
import { BoxObstacle, CircleObstacle } from '../types/gameContracts';

const DEFAULT_HERO_RADIUS = 0.36;
const SOLVER_ITERATIONS = 4;
const EPSILON = 1e-8;

interface CachedBoxObstacle {
  readonly obs: BoxObstacle;
  readonly cosR: number;
  readonly sinR: number;
}

/**
 * Lightweight 2D-on-XZ iterative collision solver for Christmas Town.
 * Handles circle-vs-circle obstacles, circle-vs-OBB (Y-rotated) cottages,
 * and clamping within the snow island's walkable perimeter for silky wall sliding.
 */
export class CollisionWorld {
  private readonly circles: readonly CircleObstacle[];
  private readonly boxes: readonly CachedBoxObstacle[];
  private readonly maxWalkableRadius: number;

  constructor(
    circles: readonly CircleObstacle[] = CIRCLE_OBSTACLES,
    boxes: readonly BoxObstacle[] = BOX_OBSTACLES,
    maxWalkableRadius: number = WALKABLE_MAX_RADIUS,
  ) {
    this.circles = circles;
    this.boxes = boxes.map((obs) => ({
      obs,
      cosR: Math.cos(obs.rotY),
      sinR: Math.sin(obs.rotY),
    }));
    this.maxWalkableRadius = maxWalkableRadius;
  }

  /**
   * Resolves horizontal (X/Z) penetration in-place against all circular props,
   * rotated cottage OBBs, and the outer island perimeter. Preserves Y height.
   */
  public resolvePosition(
    pos: THREE.Vector3,
    heroRadius: number = DEFAULT_HERO_RADIUS,
  ): THREE.Vector3 {
    const safeRadius = Math.max(0.05, heroRadius);
    const outerLimit = Math.max(0.5, this.maxWalkableRadius - safeRadius);
    const outerLimitSq = outerLimit * outerLimit;

    for (let iter = 0; iter < SOLVER_ITERATIONS; iter += 1) {
      let moved = false;

      // 1. Circle vs Circle pushout
      for (let i = 0; i < this.circles.length; i += 1) {
        const circle = this.circles[i];
        const dx = pos.x - circle.x;
        const dz = pos.z - circle.z;
        const minDist = circle.radius + safeRadius;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist) {
          if (distSq > EPSILON) {
            const dist = Math.sqrt(distSq);
            const push = minDist - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            pos.z += minDist;
          }
          moved = true;
        }
      }

      // 2. Circle vs Oriented Bounding Box (rotated by rotY around +Y)
      for (let i = 0; i < this.boxes.length; i += 1) {
        const { obs, cosR, sinR } = this.boxes[i];
        const dx = pos.x - obs.x;
        const dz = pos.z - obs.z;

        // World offset -> Box local space (inverse Y rotation: -rotY)
        const localX = dx * cosR - dz * sinR;
        const localZ = dx * sinR + dz * cosR;

        // Closest point on local AABB [-halfW, halfW] x [-halfD, halfD]
        const clampedX = Math.max(-obs.halfW, Math.min(obs.halfW, localX));
        const clampedZ = Math.max(-obs.halfD, Math.min(obs.halfD, localZ));

        const diffX = localX - clampedX;
        const diffZ = localZ - clampedZ;
        const distSq = diffX * diffX + diffZ * diffZ;

        if (distSq < safeRadius * safeRadius) {
          let pushLocalX = 0;
          let pushLocalZ = 0;

          if (distSq > EPSILON) {
            const dist = Math.sqrt(distSq);
            const pen = safeRadius - dist;
            pushLocalX = (diffX / dist) * pen;
            pushLocalZ = (diffZ / dist) * pen;
          } else {
            // Center lies inside the box: eject along shallowest local axis
            const penX = obs.halfW - Math.abs(localX);
            const penZ = obs.halfD - Math.abs(localZ);
            if (penX < penZ) {
              const signX = localX >= 0 ? 1 : -1;
              pushLocalX = signX * (penX + safeRadius);
            } else {
              const signZ = localZ >= 0 ? 1 : -1;
              pushLocalZ = signZ * (penZ + safeRadius);
            }
          }

          // Box local push -> World space (forward Y rotation: +rotY)
          pos.x += pushLocalX * cosR + pushLocalZ * sinR;
          pos.z += -pushLocalX * sinR + pushLocalZ * cosR;
          moved = true;
        }
      }

      // 3. Clamp smoothly within walkable snow island boundary
      const radialSq = pos.x * pos.x + pos.z * pos.z;
      if (radialSq > outerLimitSq) {
        const radialDist = Math.sqrt(radialSq);
        const scale = outerLimit / radialDist;
        pos.x *= scale;
        pos.z *= scale;
        moved = true;
      }

      if (!moved) {
        break;
      }
    }

    return pos;
  }
}
