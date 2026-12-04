"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { XR, useXR, type XRStore } from "@react-three/xr";
import * as THREE from "three";
import type { TourStyle } from "@/lib/properties";
import {
  EYE_H,
  WALL_H,
  buildColliders,
  hits,
  items,
  resolveColor,
  roomAt,
  rooms,
  slabs,
  type Item,
} from "@/lib/tour-layout";

/** Ponte entre a interface (joystick, chips de cômodo) e a cena 3D. */
export class TourApi {
  move = { x: 0, z: 0 };
  private jumper: ((roomId: string) => void) | null = null;
  setMove(x: number, z: number) {
    this.move = { x, z };
  }
  setJumper(fn: ((roomId: string) => void) | null) {
    this.jumper = fn;
  }
  jumpTo(roomId: string) {
    this.jumper?.(roomId);
  }
}

type SceneProps = {
  store: XRStore;
  style: TourStyle;
  furnished: boolean;
  gyroOn: boolean;
  api: TourApi;
  startRoomId: string;
  onRoom: (id: string) => void;
};

export default function TourScene({ store, ...props }: SceneProps) {
  return (
    <Canvas
      camera={{ fov: 72, near: 0.05, far: 80, position: [0, EYE_H, 0] }}
      gl={{ antialias: true, alpha: true }}
      dpr={[1, 2]}
      style={{ touchAction: "none" }}
    >
      <XR store={store}>
        <World {...props} />
      </XR>
    </Canvas>
  );
}

function World({ style, furnished, gyroOn, api, startRoomId, onRoom }: Omit<SceneProps, "store">) {
  const mode = useXR((s) => s.mode); // "immersive-ar" | "immersive-vr" | null
  const inAR = mode === "immersive-ar";
  const start = rooms.find((r) => r.id === startRoomId) ?? rooms[0];

  return (
    <>
      {!inAR && <color attach="background" args={["#d6e6f2"]} />}
      {!inAR && <fog attach="fog" args={["#d6e6f2", 18, 60]} />}
      <hemisphereLight args={["#ffffff", "#8a7a68", 0.85]} />
      <directionalLight position={[8, 14, 6]} intensity={0.9} />

      {/* Em AR, o usuário nasce em (0,0,0) do mundo real: deslocamos a casa para ele "nascer" na sala. */}
      <group position={inAR ? [-start.spawn.x, 0, -start.spawn.z] : [0, 0, 0]}>
        <House style={style} furnished={furnished} inAR={inAR} />
      </group>

      {!inAR && (
        <Player api={api} furnished={furnished} gyroOn={gyroOn} start={start} onRoom={onRoom} />
      )}
    </>
  );
}

// ───────────────────────── Casa

function House({ style, furnished, inAR }: { style: TourStyle; furnished: boolean; inAR: boolean }) {
  return (
    <group>
      {rooms.map((r) => {
        const tile = r.id === "cozinha" || r.id === "banheiro";
        return (
          <mesh
            key={r.id}
            position={[(r.x0 + r.x1) / 2, -0.025, (r.z0 + r.z1) / 2]}
            receiveShadow
          >
            <boxGeometry args={[r.x1 - r.x0, 0.05, r.z1 - r.z0]} />
            <meshStandardMaterial
              color={r.id === "banheiro" ? "#cfd6dc" : tile ? "#d8d3c8" : style.floor}
              roughness={tile ? 0.35 : 0.7}
            />
          </mesh>
        );
      })}

      {!inAR && (
        <mesh position={[5, WALL_H, 4]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10, 8]} />
          <meshStandardMaterial color="#fbfbfa" roughness={1} />
        </mesh>
      )}

      {slabs.map((s, i) =>
        s.kind === "glass" ? (
          <mesh key={i} position={[s.x, s.y, s.z]}>
            <boxGeometry args={[s.w, s.h, s.d]} />
            <meshStandardMaterial color="#bfe0f2" transparent opacity={0.22} roughness={0.05} />
          </mesh>
        ) : (
          <mesh key={i} position={[s.x, s.y, s.z]}>
            <boxGeometry args={[s.w, s.h, s.d]} />
            <meshStandardMaterial color={style.wall} roughness={0.95} />
          </mesh>
        ),
      )}

      {items.map((it) => (
        <Furniture key={it.id} item={it} style={style} furnished={furnished} />
      ))}

      {rooms.map((r) => (
        <pointLight
          key={r.id}
          position={[(r.x0 + r.x1) / 2, WALL_H - 0.7, (r.z0 + r.z1) / 2]}
          intensity={r.id === "banheiro" ? 3 : 6}
          distance={10}
          decay={1.4}
          color="#fff4e0"
        />
      ))}
    </group>
  );
}

/** Móvel com animação de "aparecer/sumir" ao alternar mobiliado/vazio. */
function Furniture({ item, style, furnished }: { item: Item; style: TourStyle; furnished: boolean }) {
  const group = useRef<THREE.Group>(null);
  const target = item.fixed || furnished ? 1 : 0;
  const scale = useRef(target);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    scale.current += (target - scale.current) * Math.min(1, dt * 9);
    if (Math.abs(target - scale.current) < 0.002) scale.current = target;
    g.visible = scale.current > 0.01;
    g.scale.set(1, Math.max(scale.current, 0.001), 1);
  });

  const y0 = item.y0 ?? 0;
  const color = resolveColor(item.color, style);
  return (
    <group ref={group} position={[item.x, y0, item.z]} visible={target === 1}>
      <mesh position={[0, item.h / 2, 0]}>
        {item.shape === "cyl" ? (
          <cylinderGeometry args={[item.w / 2, item.w / 2, item.h, 20]} />
        ) : (
          <boxGeometry args={[item.w, item.h, item.d]} />
        )}
        {item.glass ? (
          <meshStandardMaterial color={color} transparent opacity={0.25} roughness={0.05} />
        ) : (
          <meshStandardMaterial color={color} roughness={0.8} />
        )}
      </mesh>
    </group>
  );
}

// ───────────────────────── Jogador (primeira pessoa)

const _euler = new THREE.Euler();
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
const _zee = new THREE.Vector3(0, 0, 1);

const deviceQuat = (out: THREE.Quaternion, alpha: number, beta: number, gamma: number, orient: number) => {
  _euler.set(beta, alpha, -gamma, "YXZ");
  out.setFromEuler(_euler);
  out.multiply(_q1);
  out.multiply(_q0.setFromAxisAngle(_zee, -orient));
  return out;
};

function Player({
  api,
  furnished,
  gyroOn,
  start,
  onRoom,
}: {
  api: TourApi;
  furnished: boolean;
  gyroOn: boolean;
  start: (typeof rooms)[number];
  onRoom: (id: string) => void;
}) {
  const { camera, gl } = useThree();
  const colliders = useMemo(() => buildColliders(furnished), [furnished]);
  const collidersRef = useRef(colliders);
  useEffect(() => {
    collidersRef.current = colliders;
  }, [colliders]);

  const s = useRef({
    x: start.spawn.x,
    z: start.spawn.z,
    yaw: start.spawn.yaw,
    pitch: -0.1,
    target: null as null | { x: number; z: number; yaw: number },
    gyro: { alpha: 0, beta: 0, gamma: 0, has: false },
    yawOffset: 0,
    room: "",
    keys: new Set<string>(),
  });
  const devQ = useRef(new THREE.Quaternion());
  const yawQ = useRef(new THREE.Quaternion());
  const gyroRef = useRef(gyroOn);
  useEffect(() => {
    gyroRef.current = gyroOn;
    if (gyroOn) s.current.yawOffset = s.current.yaw; // alinha ao ponto de vista atual
  }, [gyroOn]);

  // API de navegação para a interface
  useEffect(() => {
    api.setJumper((id: string) => {
      const r = rooms.find((x) => x.id === id);
      if (r) s.current.target = { ...r.spawn };
    });
    return () => api.setJumper(null);
  }, [api]);

  // Arrastar para olhar + teclado + giroscópio
  useEffect(() => {
    const el = gl.domElement;
    const st = s.current;
    let dragging = false;
    let lx = 0;
    let ly = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      if (gyroRef.current) {
        st.yawOffset += dx * 0.004;
      } else {
        st.yaw += dx * 0.0042;
        st.pitch = THREE.MathUtils.clamp(st.pitch + dy * 0.0035, -1.2, 1.2);
      }
      st.target = null;
    };
    const up = (e: PointerEvent) => {
      dragging = false;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    const kd = (e: KeyboardEvent) => st.keys.add(e.key.toLowerCase());
    const ku = (e: KeyboardEvent) => st.keys.delete(e.key.toLowerCase());
    const orient = (e: DeviceOrientationEvent) => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      st.gyro = {
        alpha: THREE.MathUtils.degToRad(e.alpha),
        beta: THREE.MathUtils.degToRad(e.beta),
        gamma: THREE.MathUtils.degToRad(e.gamma),
        has: true,
      };
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("deviceorientation", orient);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("deviceorientation", orient);
    };
  }, [gl]);

  useFrame((_, dtRaw) => {
    const st = s.current;
    const dt = Math.min(dtRaw, 0.05);
    const useGyro = gyroRef.current && st.gyro.has;

    // 1) transição suave para um cômodo
    if (st.target) {
      const k = 1 - Math.exp(-dt * 4.5);
      st.x += (st.target.x - st.x) * k;
      st.z += (st.target.z - st.z) * k;
      let dyaw = st.target.yaw - st.yaw;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      st.yaw += dyaw * k;
      st.pitch += (-0.1 - st.pitch) * k;
      if (useGyro) st.yawOffset += dyaw * k;
      if (Math.abs(st.target.x - st.x) + Math.abs(st.target.z - st.z) + Math.abs(dyaw) < 0.02) st.target = null;
    }

    // 2) orientação da câmera
    let heading = st.yaw;
    if (useGyro) {
      const orient = THREE.MathUtils.degToRad(
        (typeof screen !== "undefined" && screen.orientation?.angle) || 0,
      );
      deviceQuat(devQ.current, st.gyro.alpha, st.gyro.beta, st.gyro.gamma, orient);
      yawQ.current.setFromAxisAngle(new THREE.Vector3(0, 1, 0), st.yawOffset);
      camera.quaternion.copy(yawQ.current).multiply(devQ.current);
      _euler.setFromQuaternion(camera.quaternion, "YXZ");
      heading = _euler.y;
      st.yaw = heading;
    } else {
      camera.rotation.set(st.pitch, st.yaw, 0, "YXZ");
    }

    // 3) movimento (joystick + teclado) com colisão
    let mx = api.move.x;
    let mz = api.move.z;
    const k = st.keys;
    if (k.has("w") || k.has("arrowup")) mz += 1;
    if (k.has("s") || k.has("arrowdown")) mz -= 1;
    if (k.has("d") || k.has("arrowright")) mx += 1;
    if (k.has("a") || k.has("arrowleft")) mx -= 1;
    const len = Math.hypot(mx, mz);
    if (len > 0.05) {
      if (len > 1) {
        mx /= len;
        mz /= len;
      }
      st.target = null;
      const speed = 1.7;
      const fx = -Math.sin(heading);
      const fz = -Math.cos(heading);
      const rx = Math.cos(heading);
      const rz = -Math.sin(heading);
      const dx = (fx * mz + rx * mx) * speed * dt;
      const dz = (fz * mz + rz * mx) * speed * dt;
      const rects = collidersRef.current;
      if (!hits(st.x + dx, st.z, rects)) st.x += dx;
      if (!hits(st.x, st.z + dz, rects)) st.z += dz;
      st.x = THREE.MathUtils.clamp(st.x, 0.3, 9.7);
      st.z = THREE.MathUtils.clamp(st.z, 0.3, 7.7);
    }

    camera.position.set(st.x, EYE_H, st.z);

    const r = roomAt(st.x, st.z);
    if (r && r.id !== st.room) {
      st.room = r.id;
      onRoom(r.id);
    }
  });

  return null;
}
