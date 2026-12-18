import RAPIER from "@dimforge/rapier3d-compat";
import { ARENA_RADIUS, GRAVITY } from "./config";

export interface FighterBody {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  halfHeight: number; // نصف ارتفاع الكبسولة الكلي (مركز الجسم فوق القدمين)
}

export class PhysicsWorld {
  world: RAPIER.World;
  private ball: RAPIER.Ball;
  private lastRadius = 0.3;

  private constructor() {
    this.world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
    this.world.timestep = 1 / 60;
    this.ball = new RAPIER.Ball(0.3);
    this.buildArena();
  }

  static async create(): Promise<PhysicsWorld> {
    await RAPIER.init();
    return new PhysicsWorld();
  }

  private buildArena() {
    const w = this.world;
    // الأرضية
    w.createCollider(RAPIER.ColliderDesc.cuboid(ARENA_RADIUS + 3, 0.5, ARENA_RADIUS + 3).setTranslation(0, -0.5, 0).setFriction(0));
    // جدار دائري غير مرئي
    const segs = 36;
    const half = (Math.PI * (ARENA_RADIUS + 1)) / segs + 0.05;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const phi = -a;
      const q = { x: 0, y: Math.sin(phi / 2), z: 0, w: Math.cos(phi / 2) };
      w.createCollider(
        RAPIER.ColliderDesc.cuboid(0.5, 8, half)
          .setTranslation(Math.cos(a) * (ARENA_RADIUS + 0.5), 4, Math.sin(a) * (ARENA_RADIUS + 0.5))
          .setRotation(q)
          .setFriction(0),
      );
    }
  }

  createFighter(x: number, z: number, height: number, radius: number, density: number): FighterBody {
    const halfHeight = height / 2;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(x, halfHeight + 0.02, z).lockRotations().setLinearDamping(0).setCanSleep(false),
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(halfHeight - radius, radius).setFriction(0).setRestitution(0).setDensity(density),
      body,
    );
    return { body, collider, halfHeight };
  }

  step() {
    this.world.step();
  }

  /** يعيد معرفات الكولايدرات التي تتقاطع مع كرة الإصابة (باستثناء جسم المهاجم) */
  overlapSphere(x: number, y: number, z: number, r: number, excludeBody: RAPIER.RigidBody): number[] {
    if (Math.abs(r - this.lastRadius) > 1e-4) {
      this.ball = new RAPIER.Ball(r);
      this.lastRadius = r;
    }
    const out: number[] = [];
    this.world.intersectionsWithShape(
      { x, y, z },
      { x: 0, y: 0, z: 0, w: 1 },
      this.ball,
      (c) => {
        out.push(c.handle);
        return true;
      },
      RAPIER.QueryFilterFlags.EXCLUDE_FIXED,
      undefined,
      undefined,
      excludeBody,
    );
    return out;
  }

  dispose() {
    this.world.free();
  }
}
