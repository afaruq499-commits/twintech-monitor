"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  AlertTriangle,
  Box,
  ChevronRight,
  Compass,
  DoorOpen,
  Eye,
  Hand,
  Info,
  Layers,
  MousePointer2,
  Rotate3d,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  moveSelectedPanelItems,
  toggleSelectionId,
  type OuterPanelLayoutData,
  type PanelLayoutData,
  type PanelLayoutItem,
  type PanelViewMode,
} from "@/lib/panel-layout-template";
import { calculateSmartMagneticSnap } from "@/lib/panel-magnetic-guide";
import {
  buildFullCabinetAssembly3D,
  buildMountingPlate3D,
  buildPanelItem3DGroup,
  disposeObject3D,
} from "@/lib/panel-3d-cad-builders";

export interface PanelRealistic3DViewportProps {
  activePanelMode: PanelViewMode;
  mainLayout: PanelLayoutData;
  hmiLayout: PanelLayoutData;
  opMountingLayout: PanelLayoutData;
  outerPanel: OuterPanelLayoutData;
  selectedItemIds: string[];
  smartSnapEnabled: boolean;
  showLeftSidebar: boolean;
  eligiblePRCount: number;
  onShowLeftSidebar: () => void;
  onSelectIds: (ids: string[]) => void;
  onUpdateActiveItems: (
    updater: (prevItems: PanelLayoutItem[]) => PanelLayoutItem[]
  ) => void;
}

type Tool3DMode = "SMART" | "ORBIT" | "PAN";
type SolidWorksTheme = "SOLIDWORKS" | "DARK_CAD" | "WIREFRAME";

interface OrbitCameraState {
  yawDeg: number;
  pitchDeg: number;
  zoom: number;
  panX: number;
  panY: number;
}

const SW_CAMERA_PRESETS: Record<
  "ISO_RIGHT" | "ISO_LEFT" | "FRONT" | "TOP" | "SIDE_RIGHT",
  Omit<OrbitCameraState, "panX" | "panY">
> = {
  ISO_RIGHT: { yawDeg: 30, pitchDeg: 18, zoom: 0.85 },
  ISO_LEFT: { yawDeg: -30, pitchDeg: 18, zoom: 0.85 },
  FRONT: { yawDeg: 0, pitchDeg: 2, zoom: 0.95 },
  TOP: { yawDeg: 0, pitchDeg: 62, zoom: 0.82 },
  SIDE_RIGHT: { yawDeg: 68, pitchDeg: 12, zoom: 0.85 },
};

function getItemBuildFingerprint(item: PanelLayoutItem, wireframe: boolean): string {
  return [
    item.type,
    item.category,
    item.specificModel || "",
    Math.round(item.widthMm * 10),
    Math.round(item.heightMm * 10),
    item.profileSize || "",
    item.tagLabel || "",
    item.partType || "",
    wireframe ? "WF" : "SH",
  ].join("|");
}

function SolidWorksAxisTriad({
  yawDeg,
  pitchDeg,
}: {
  yawDeg: number;
  pitchDeg: number;
}) {
  const axes = useMemo(() => {
    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const euler = new THREE.Euler(-pitch, -yaw, 0, "XYZ");
    const q = new THREE.Quaternion().setFromEuler(euler);
    const len = 18;
    const raw = [
      { label: "X", color: "#ef4444", v: new THREE.Vector3(1, 0, 0).applyQuaternion(q) },
      { label: "Y", color: "#22c55e", v: new THREE.Vector3(0, 1, 0).applyQuaternion(q) },
      { label: "Z", color: "#3b82f6", v: new THREE.Vector3(0, 0, 1).applyQuaternion(q) },
    ];
    return raw
      .sort((a, b) => a.v.z - b.v.z)
      .map((a) => ({
        ...a,
        x2: 26 + a.v.x * len,
        y2: 26 - a.v.y * len,
      }));
  }, [yawDeg, pitchDeg]);

  return (
    <div className="pointer-events-none select-none rounded-xl bg-slate-900/75 border border-slate-700/80 p-1.5 backdrop-blur-xs shadow-lg">
      <svg width="52" height="52" viewBox="0 0 52 52">
        <circle cx="26" cy="26" r="2.2" fill="#e2e8f0" />
        {axes.map((ax) => (
          <g key={ax.label}>
            <line
              x1="26"
              y1="26"
              x2={ax.x2}
              y2={ax.y2}
              stroke={ax.color}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <text
              x={26 + (ax.x2 - 26) * 1.24}
              y={26 + (ax.y2 - 26) * 1.24 + 3}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              fill={ax.color}
            >
              {ax.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function PanelSolidWorks3DCanvas({
  activePanelMode,
  mainLayout,
  hmiLayout,
  opMountingLayout,
  outerPanel,
  selectedItemIds,
  smartSnapEnabled,
  showLeftSidebar,
  eligiblePRCount,
  onShowLeftSidebar,
  onSelectIds,
  onUpdateActiveItems,
}: PanelRealistic3DViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [theme, setTheme] = useState<SolidWorksTheme>("SOLIDWORKS");
  const [tool3D, setTool3D] = useState<Tool3DMode>("SMART");
  const [spacePressed, setSpacePressed] = useState(false);

  const [cameraHud, setCameraHud] = useState<OrbitCameraState>({
    ...SW_CAMERA_PRESETS.ISO_RIGHT,
    panX: 0,
    panY: 0,
  });
  const cameraStateRef = useRef<OrbitCameraState>(cameraHud);

  const [fullCabinetView, setFullCabinetView] = useState<boolean>(
    activePanelMode === "OUTER"
  );
  const [doorOpenDeg, setDoorOpenDeg] = useState<number>(
    activePanelMode === "OUTER" ? 65 : 0
  );
  const [xrayDoor, setXrayDoor] = useState<boolean>(false);

  useEffect(() => {
    if (activePanelMode === "OUTER") {
      setFullCabinetView(true);
      setDoorOpenDeg((prev) => (prev < 15 ? 65 : prev));
    }
  }, [activePanelMode]);

  const activeLayout: PanelLayoutData =
    activePanelMode === "HMI"
      ? hmiLayout
      : activePanelMode === "OP_MOUNTING"
        ? opMountingLayout
        : mainLayout;

  const sceneWidth = fullCabinetView
    ? outerPanel.enclosure.widthMm
    : activeLayout.enclosure.widthMm;
  const sceneHeight = fullCabinetView
    ? outerPanel.enclosure.heightMm
    : activeLayout.enclosure.heightMm;

  const sceneDimsRef = useRef({ sceneWidth, sceneHeight });
  sceneDimsRef.current = { sceneWidth, sceneHeight };

  const threeRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    worldGroup: THREE.Group;
    plateGroup: THREE.Group | null;
    cabinetGroup: THREE.Group | null;
    doorPivot: THREE.Group | null;
    doorPanelMesh: THREE.Mesh | null;
    itemCache: Map<string, { fingerprint: string; group: THREE.Group }>;
    selectableGroups: THREE.Group[];
    selectionGroup: THREE.Group;
    floorGrid: THREE.GridHelper;
    frameId: number | null;
  } | null>(null);

  const syncCameraTransform = useCallback(() => {
    const ctx = threeRefs.current;
    if (!ctx) return;
    const st = cameraStateRef.current;
    const { sceneWidth: sw, sceneHeight: sh } = sceneDimsRef.current;
    const baseDist = Math.max(280, Math.max(sw, sh) * 1.48);
    const dist = baseDist / Math.max(0.25, st.zoom);

    const yaw = (st.yawDeg * Math.PI) / 180;
    const pitch = (st.pitchDeg * Math.PI) / 180;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const target = new THREE.Vector3(st.panX, st.panY, 18);
    ctx.camera.position.set(
      target.x + dist * cosP * Math.sin(yaw),
      target.y + dist * sinP,
      target.z + dist * cosP * Math.cos(yaw)
    );
    ctx.camera.up.set(0, 1, 0);
    ctx.camera.lookAt(target);
    ctx.camera.updateMatrixWorld();
  }, []);

  const updateCamera = useCallback(
    (updater: (prev: OrbitCameraState) => OrbitCameraState) => {
      const next = updater(cameraStateRef.current);
      cameraStateRef.current = next;
      setCameraHud(next);
      syncCameraTransform();
    },
    [syncCameraTransform]
  );

  // Inisialisasi WebGL Renderer, Studio Lights & Animation Loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(
        "WebGL 3D tidak tersedia pada browser ini. Gunakan mode CAD 2D atau aktifkan akselerasi hardware."
      );
      return;
    }

    setWebglError(null);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);
    renderer.setSize(width, height);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 2, 12000);

    // Pencahayaan Studio 3-Titik (SolidWorks RealView style)
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(420, 520, 760);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 50;
    keyLight.shadow.camera.far = 3000;
    keyLight.shadow.camera.left = -600;
    keyLight.shadow.camera.right = 600;
    keyLight.shadow.camera.top = 600;
    keyLight.shadow.camera.bottom = -600;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.72);
    fillLight.position.set(-480, -180, 420);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfef9c3, 0.48);
    rimLight.position.set(0, 420, -520);
    scene.add(rimLight);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const selectionGroup = new THREE.Group();
    scene.add(selectionGroup);

    const floorGrid = new THREE.GridHelper(2400, 48, 0x94a3b8, 0xcbd5e1);
    floorGrid.rotation.x = Math.PI / 2;
    floorGrid.position.set(0, 0, -24);
    (floorGrid.material as THREE.Material).transparent = true;
    (floorGrid.material as THREE.Material).opacity = 0.25;
    scene.add(floorGrid);

    threeRefs.current = {
      renderer,
      scene,
      camera,
      worldGroup,
      plateGroup: null,
      cabinetGroup: null,
      doorPivot: null,
      doorPanelMesh: null,
      itemCache: new Map(),
      selectableGroups: [],
      selectionGroup,
      floorGrid,
      frameId: null,
    };

    syncCameraTransform();

    const resizeObserver = new ResizeObserver(() => {
      if (!threeRefs.current || !container) return;
      const rw = Math.max(200, container.clientWidth);
      const rh = Math.max(200, container.clientHeight);
      threeRefs.current.camera.aspect = rw / rh;
      threeRefs.current.camera.updateProjectionMatrix();
      threeRefs.current.renderer.setSize(rw, rh);
    });
    resizeObserver.observe(container);

    let active = true;
    const renderLoop = () => {
      if (!active || !threeRefs.current) return;
      threeRefs.current.renderer.render(
        threeRefs.current.scene,
        threeRefs.current.camera
      );
      threeRefs.current.frameId = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    return () => {
      active = false;
      resizeObserver.disconnect();
      const refs = threeRefs.current;
      if (refs) {
        if (refs.frameId !== null) cancelAnimationFrame(refs.frameId);
        disposeObject3D(refs.scene);
        refs.renderer.dispose();
        if (refs.renderer.domElement.parentNode === container) {
          container.removeChild(refs.renderer.domElement);
        }
      }
      threeRefs.current = null;
    };
  }, [syncCameraTransform]);

  // Sinkronisasi tema grid & kamera saat dimensi panel berubah
  useEffect(() => {
    const refs = threeRefs.current;
    if (!refs) return;
    const mat = refs.floorGrid.material as THREE.LineBasicMaterial;
    if (theme === "DARK_CAD") {
      mat.opacity = 0.22;
    } else if (theme === "WIREFRAME") {
      mat.opacity = 0.35;
    } else {
      mat.opacity = 0.16;
    }
    syncCameraTransform();
  }, [theme, sceneWidth, sceneHeight, syncCameraTransform]);

  const doorOpenDegRef = useRef(doorOpenDeg);
  doorOpenDegRef.current = doorOpenDeg;
  const xrayDoorRef = useRef(xrayDoor);
  xrayDoorRef.current = xrayDoor;

  // Sinkronisasi geometri kabinet / mounting plate + komponen 3D SolidWorks
  useEffect(() => {
    const refs = threeRefs.current;
    if (!refs) return;
    const wireframe = theme === "WIREFRAME";
    const plateW = activeLayout.enclosure.widthMm;
    const plateH = activeLayout.enclosure.heightMm;

    if (fullCabinetView) {
      refs.itemCache.forEach(({ group }) => {
        refs.worldGroup.remove(group);
        disposeObject3D(group);
      });
      refs.itemCache.clear();
      if (refs.plateGroup) {
        refs.worldGroup.remove(refs.plateGroup);
        disposeObject3D(refs.plateGroup);
        refs.plateGroup = null;
      }
      if (refs.cabinetGroup) {
        refs.worldGroup.remove(refs.cabinetGroup);
        disposeObject3D(refs.cabinetGroup);
        refs.cabinetGroup = null;
      }

      const selectableMap = new Map<string, THREE.Group>();
      const built = buildFullCabinetAssembly3D({
        outerPanel,
        mainLayout,
        doorOpenDeg: doorOpenDegRef.current,
        xrayDoor: xrayDoorRef.current,
        selectableItemMap: selectableMap,
        interactiveMainMode: activePanelMode === "MAIN",
        options: { wireframe, showEdges: true },
      });
      refs.worldGroup.add(built.root);
      refs.cabinetGroup = built.root;
      refs.doorPivot = built.doorPivot;
      refs.doorPanelMesh = built.doorPanelMesh;
      refs.selectableGroups = Array.from(selectableMap.values());
      return;
    }

    // Mode fokus plat tunggal (MAIN / HMI / OP_MOUNTING): update incremental O(1) saat drag
    if (refs.cabinetGroup) {
      refs.worldGroup.remove(refs.cabinetGroup);
      disposeObject3D(refs.cabinetGroup);
      refs.cabinetGroup = null;
      refs.doorPivot = null;
      refs.doorPanelMesh = null;
    }

    if (refs.plateGroup) {
      refs.worldGroup.remove(refs.plateGroup);
      disposeObject3D(refs.plateGroup);
    }
    const nextPlate = buildMountingPlate3D(
      plateW,
      plateH,
      activePanelMode === "HMI" ? 10 : 3,
      activePanelMode === "HMI",
      { wireframe, showEdges: true }
    );
    refs.worldGroup.add(nextPlate);
    refs.plateGroup = nextPlate;

    const currentIds = new Set<string>();
    const nextSelectable: THREE.Group[] = [];

    for (const item of activeLayout.items) {
      currentIds.add(item.id);
      const fp = getItemBuildFingerprint(item, wireframe);
      const cached = refs.itemCache.get(item.id);
      const cx = -plateW / 2 + item.xMm + item.widthMm / 2;
      const cy = plateH / 2 - (item.yMm + item.heightMm / 2);

      if (cached && cached.fingerprint === fp) {
        cached.group.position.set(cx, cy, 0);
        nextSelectable.push(cached.group);
      } else {
        if (cached) {
          refs.worldGroup.remove(cached.group);
          disposeObject3D(cached.group);
        }
        const builtItem = buildPanelItem3DGroup(item, {
          wireframe,
          showEdges: true,
        });
        builtItem.position.set(cx, cy, 0);
        refs.worldGroup.add(builtItem);
        refs.itemCache.set(item.id, { fingerprint: fp, group: builtItem });
        nextSelectable.push(builtItem);
      }
    }

    for (const [id, entry] of refs.itemCache.entries()) {
      if (!currentIds.has(id)) {
        refs.worldGroup.remove(entry.group);
        disposeObject3D(entry.group);
        refs.itemCache.delete(id);
      }
    }
    refs.selectableGroups = nextSelectable;
  }, [
    fullCabinetView,
    theme,
    activePanelMode,
    activeLayout,
    outerPanel,
    mainLayout,
  ]);

  // Animasi engsel pintu & mode X-Ray secara langsung tanpa rebuild geometri kabinet
  useEffect(() => {
    const refs = threeRefs.current;
    if (!refs || !fullCabinetView) return;
    if (refs.doorPivot) {
      refs.doorPivot.rotation.y = -((doorOpenDeg * Math.PI) / 180);
    }
    if (refs.doorPanelMesh) {
      const mat = refs.doorPanelMesh.material as THREE.MeshStandardMaterial;
      const wf = theme === "WIREFRAME";
      mat.transparent = xrayDoor && !wf;
      mat.opacity = xrayDoor && !wf ? 0.25 : 1;
      mat.needsUpdate = true;
    }
  }, [fullCabinetView, doorOpenDeg, xrayDoor, theme]);

  // Kotak sorotan biru SolidWorks untuk komponen terpilih
  useEffect(() => {
    const refs = threeRefs.current;
    if (!refs) return;
    while (refs.selectionGroup.children.length > 0) {
      const child = refs.selectionGroup.children[0];
      refs.selectionGroup.remove(child);
      disposeObject3D(child);
    }

    const selectedSet = new Set(selectedItemIds);
    for (const grp of refs.selectableGroups) {
      const itemId = grp.userData?.itemId as string | undefined;
      if (!itemId || !selectedSet.has(itemId)) continue;
      const helper = new THREE.BoxHelper(grp, 0x0284c7);
      refs.selectionGroup.add(helper);
    }
  }, [selectedItemIds, activeLayout.items, fullCabinetView, theme]);

  // Wheel Zoom pada Stage WebGL
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      updateCamera((c) => ({
        ...c,
        zoom: Math.max(0.28, Math.min(2.6, Number((c.zoom + delta).toFixed(2)))),
      }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [updateCamera]);

  // Space bar untuk Pan cepat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const dragCameraRef = useRef<{
    kind: "ORBIT" | "PAN";
    startX: number;
    startY: number;
    initCamera: OrbitCameraState;
  } | null>(null);

  const dragPartRef = useRef<{
    anchorId: string;
    dragIds: string[];
    startHitX: number;
    startHitY: number;
    initialPositions: Record<string, { xMm: number; yMm: number }>;
  } | null>(null);

  const raycastPlaneZ0 = useCallback((clientX: number, clientY: number) => {
    const refs = threeRefs.current;
    const container = containerRef.current;
    if (!refs || !container) return null;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, refs.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const pt = new THREE.Vector3();
    return raycaster.ray.intersectPlane(plane, pt) ? pt : null;
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button === 1 || e.shiftKey || spacePressed || tool3D === "PAN") {
      dragCameraRef.current = {
        kind: "PAN",
        startX: e.clientX,
        startY: e.clientY,
        initCamera: cameraStateRef.current,
      };
      return;
    }

    if (e.button === 2 || tool3D === "ORBIT") {
      dragCameraRef.current = {
        kind: "ORBIT",
        startX: e.clientX,
        startY: e.clientY,
        initCamera: cameraStateRef.current,
      };
      return;
    }

    if (e.button !== 0) return;

    const refs = threeRefs.current;
    const container = containerRef.current;
    if (refs && container) {
      const rect = container.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, refs.camera);
      const hits = raycaster.intersectObjects(refs.selectableGroups, true);

      let hitItemId: string | null = null;
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj) {
          if (typeof obj.userData?.itemId === "string") {
            hitItemId = obj.userData.itemId;
            break;
          }
          obj = obj.parent;
        }
      }

      if (hitItemId) {
        if (e.ctrlKey || e.metaKey) {
          onSelectIds(toggleSelectionId(selectedItemIds, hitItemId, true));
          return;
        }

        const alreadyGroup =
          selectedItemIds.length > 1 && selectedItemIds.includes(hitItemId);
        const activeIds = alreadyGroup ? selectedItemIds : [hitItemId];
        if (!alreadyGroup) {
          onSelectIds([hitItemId]);
        }

        const hitPt = raycastPlaneZ0(e.clientX, e.clientY);
        if (hitPt) {
          const initialPositions: Record<string, { xMm: number; yMm: number }> = {};
          const sourceItems =
            fullCabinetView && activePanelMode === "MAIN"
              ? mainLayout.items
              : activeLayout.items;
          for (const it of sourceItems) {
            if (activeIds.includes(it.id)) {
              initialPositions[it.id] = { xMm: it.xMm, yMm: it.yMm };
            }
          }
          dragPartRef.current = {
            anchorId: hitItemId,
            dragIds: activeIds,
            startHitX: hitPt.x,
            startHitY: hitPt.y,
            initialPositions,
          };
          return;
        }
      } else if (!(e.ctrlKey || e.metaKey)) {
        onSelectIds([]);
      }
    }

    dragCameraRef.current = {
      kind: "ORBIT",
      startX: e.clientX,
      startY: e.clientY,
      initCamera: cameraStateRef.current,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragCameraRef.current) {
      const drag = dragCameraRef.current;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (drag.kind === "ORBIT") {
        updateCamera(() => ({
          ...drag.initCamera,
          yawDeg: drag.initCamera.yawDeg - dx * 0.35,
          pitchDeg: Math.max(
            -82,
            Math.min(82, drag.initCamera.pitchDeg + dy * 0.35)
          ),
        }));
      } else {
        const refs = threeRefs.current;
        const container = containerRef.current;
        const scaleMmPerPx =
          refs && container
            ? (Math.max(280, Math.max(sceneWidth, sceneHeight) * 1.48) /
                Math.max(0.25, drag.initCamera.zoom)) *
              (2 * Math.tan((34 * Math.PI) / 360)) /
              Math.max(200, container.clientHeight)
            : 1;
        updateCamera(() => ({
          ...drag.initCamera,
          panX: drag.initCamera.panX - dx * scaleMmPerPx,
          panY: drag.initCamera.panY + dy * scaleMmPerPx,
        }));
      }
      return;
    }

    if (dragPartRef.current) {
      const drag = dragPartRef.current;
      const hitPt = raycastPlaneZ0(e.clientX, e.clientY);
      if (!hitPt) return;

      const anchorInit = drag.initialPositions[drag.anchorId];
      if (!anchorInit) return;

      let nextX = Math.round(anchorInit.xMm + (hitPt.x - drag.startHitX));
      let nextY = Math.round(anchorInit.yMm - (hitPt.y - drag.startHitY));

      const targetLayout =
        fullCabinetView && activePanelMode === "MAIN" ? mainLayout : activeLayout;
      const dragged = targetLayout.items.find((it) => it.id === drag.anchorId);
      if (dragged) {
        const snapRes = calculateSmartMagneticSnap({
          rawX: nextX,
          rawY: nextY,
          draggedItem: dragged,
          allItems: targetLayout.items,
          dragIds: drag.dragIds,
          enclosure: targetLayout.enclosure,
          enabled: smartSnapEnabled,
        });
        nextX = snapRes.snappedX;
        nextY = snapRes.snappedY;
      }

      const dx = nextX - anchorInit.xMm;
      const dy = nextY - anchorInit.yMm;
      onUpdateActiveItems((prev) =>
        moveSelectedPanelItems(
          prev,
          drag.dragIds,
          drag.initialPositions,
          dx,
          dy,
          targetLayout.enclosure
        )
      );
    }
  };

  const handlePointerUp = () => {
    dragCameraRef.current = null;
    dragPartRef.current = null;
  };

  const bgGradient =
    theme === "DARK_CAD"
      ? "radial-gradient(circle at 50% 42%, #1e293b 0%, #0f172a 58%, #020617 100%)"
      : theme === "WIREFRAME"
        ? "linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)"
        : "linear-gradient(180deg, #b8cde0 0%, #dde8f2 48%, #f4f7fb 100%)";

  return (
    <div
      className="relative flex-1 h-full min-w-0 overflow-hidden select-none"
      style={{ background: bgGradient }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* WebGL Canvas Container */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`w-full h-full ${
          tool3D === "PAN" || spacePressed
            ? "cursor-grab"
            : tool3D === "ORBIT"
              ? "cursor-move"
              : "cursor-default"
        }`}
      />

      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/90 p-6">
          <div className="max-w-md rounded-2xl border border-amber-500/60 bg-slate-800 p-5 text-center text-xs text-amber-200 space-y-2">
            <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
            <div className="font-bold text-sm text-white">Renderer 3D Tidak Tersedia</div>
            <p>{webglError}</p>
          </div>
        </div>
      )}

      {/* TOP-LEFT HUD: Mode Drag / Orbit / Rack Assembly + Tema SolidWorks */}
      <div
        className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 pointer-events-auto"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {!showLeftSidebar && (
          <button
            type="button"
            onClick={onShowLeftSidebar}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md cursor-pointer border border-blue-400"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span>Daftar Part ({eligiblePRCount})</span>
          </button>
        )}

        <div className="bg-slate-900/90 border border-slate-700 p-1 rounded-xl flex items-center gap-1 shadow-lg backdrop-blur-xs">
          <button
            type="button"
            onClick={() => setTool3D("SMART")}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
              tool3D === "SMART"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Geser Part / Putar 3D</span>
          </button>
          <button
            type="button"
            onClick={() => setTool3D("ORBIT")}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
              tool3D === "ORBIT"
                ? "bg-indigo-600 text-white"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Rotate3d className="w-3.5 h-3.5" />
            <span>Putar 3D</span>
          </button>
          <button
            type="button"
            onClick={() => setTool3D("PAN")}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
              tool3D === "PAN"
                ? "bg-emerald-600 text-white"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span>Geser Kamera</span>
          </button>
        </div>

        {/* Switch Tema Rendering CAD: SolidWorks / Dark CAD / Wireframe */}
        <div className="bg-slate-900/90 border border-slate-700 p-1 rounded-xl flex items-center gap-1 shadow-lg backdrop-blur-xs">
          {(
            [
              { id: "SOLIDWORKS", label: "SolidWorks" },
              { id: "DARK_CAD", label: "Dark CAD" },
              { id: "WIREFRAME", label: "Wireframe" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition ${
                theme === t.id
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Toggle Rakitan Cabinet Penuh 3D */}
        <button
          type="button"
          onClick={() => setFullCabinetView((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer shadow-lg ${
            fullCabinetView
              ? "bg-amber-500 text-slate-950 border-amber-300"
              : "bg-slate-900/90 text-slate-200 border-slate-700 hover:bg-slate-800"
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          <span>
            {fullCabinetView ? "Rakitan Box Penuh: Aktif" : "Lihat Rakitan Box Penuh"}
          </span>
        </button>

        {fullCabinetView && (
          <div className="bg-slate-900/90 border border-slate-700 px-2.5 py-1 rounded-xl flex items-center gap-2 text-[11px] text-slate-200 shadow-lg backdrop-blur-xs">
            <DoorOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Pintu: {doorOpenDeg}°</span>
            <input
              type="range"
              min={0}
              max={105}
              value={doorOpenDeg}
              onChange={(e) => setDoorOpenDeg(Number(e.target.value))}
              className="w-20 accent-amber-400 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setXrayDoor((x) => !x)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer border ${
                xrayDoor
                  ? "bg-cyan-500/25 text-cyan-200 border-cyan-400"
                  : "bg-slate-800 text-slate-300 border-slate-600"
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>X-Ray</span>
            </button>
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT HUD: Presets Sudut Kamera 3D + Zoom */}
      <div
        className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-slate-900/90 border border-slate-700 px-2.5 py-1.5 rounded-xl shadow-xl backdrop-blur-xs text-[11px] pointer-events-auto"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <Compass className="w-3.5 h-3.5 text-sky-400 mr-0.5" />
        {(
          [
            { key: "ISO_RIGHT", label: "Isometrik" },
            { key: "ISO_LEFT", label: "Iso Kiri" },
            { key: "FRONT", label: "Depan" },
            { key: "SIDE_RIGHT", label: "Samping" },
            { key: "TOP", label: "Atas" },
          ] as const
        ).map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() =>
              updateCamera((c) => ({
                ...c,
                ...SW_CAMERA_PRESETS[p.key],
              }))
            }
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-blue-600 text-slate-200 hover:text-white font-bold transition cursor-pointer"
          >
            {p.label}
          </button>
        ))}

        <div className="h-4 w-px bg-slate-700 mx-0.5" />

        <button
          type="button"
          onClick={() =>
            updateCamera((c) => ({
              ...c,
              zoom: Math.max(0.28, Number((c.zoom - 0.1).toFixed(2))),
            }))
          }
          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          title="Zoom Out 3D"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="font-mono font-bold text-slate-200 min-w-[40px] text-center">
          {Math.round(cameraHud.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() =>
            updateCamera((c) => ({
              ...c,
              zoom: Math.min(2.6, Number((c.zoom + 0.1).toFixed(2))),
            }))
          }
          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          title="Zoom In 3D"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() =>
            updateCamera(() => ({
              ...SW_CAMERA_PRESETS.ISO_RIGHT,
              panX: 0,
              panY: 0,
            }))
          }
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>

        <span className="hidden xl:inline-flex items-center gap-1 text-[10px] text-slate-400 pl-2 border-l border-slate-700">
          <Info className="w-3 h-3 text-sky-400" />
          Drag area kosong = Putar 3D • Drag part = Geser 3D • Scroll = Zoom
        </span>
      </div>

      {/* Indicator Bar Atas Kanan + Triad Orientasi Sumbu XYZ */}
      <div
        className={`pointer-events-none absolute top-3 z-10 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-[10px] font-mono text-sky-300 backdrop-blur-xs flex items-center gap-2 transition-all ${
          selectedItemIds.length > 0 ? "right-64" : "right-3"
        }`}
      >
        <Layers className="w-3 h-3" />
        <span>
          Yaw {Math.round(cameraHud.yawDeg)}° • Pitch {Math.round(cameraHud.pitchDeg)}° •{" "}
          {sceneWidth}×{sceneHeight} mm
        </span>
      </div>

      <div
        className={`pointer-events-none absolute bottom-3 z-10 transition-all ${
          selectedItemIds.length > 0 ? "right-64" : "right-3"
        }`}
      >
        <SolidWorksAxisTriad
          yawDeg={cameraHud.yawDeg}
          pitchDeg={cameraHud.pitchDeg}
        />
      </div>
    </div>
  );
}
