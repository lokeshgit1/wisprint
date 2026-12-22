"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Box,
  Check,
  CircleCheck,
  CircleDot,
  FileText,
  Image as ImageIcon,
  Layers,
  Move3d,
  Printer,
  RotateCcw,
  ScanLine,
} from "lucide-react";
import { useSpringPair } from "@/components/public/KineticPrimitives";

type OrderStatus = "NEW" | "PRINTING" | "COMPLETED";

type PreviewOrder = {
  ref: string;
  customer: string;
  phone: string;
  fileName: string;
  fileKind: "pdf" | "img";
  extraFiles: number;
  size: string;
  time: string;
  status: OrderStatus;
  unviewed?: boolean;
  isNewArrival?: boolean;
};

const INITIAL_ORDERS: PreviewOrder[] = [
  {
    ref: "XR-7K4P2M",
    customer: "Priya Nair",
    phone: "+91 98765 43210",
    fileName: "Project.pdf",
    fileKind: "pdf",
    extraFiles: 1,
    size: "3.2 MB",
    time: "Just now",
    status: "NEW",
    unviewed: true,
  },
  {
    ref: "XR-4M9R2C",
    customer: "Arjun Mehta",
    phone: "+91 98201 77412",
    fileName: "ID-scan.jpg",
    fileKind: "img",
    extraFiles: 0,
    size: "840 KB",
    time: "4 min ago",
    status: "PRINTING",
  },
  {
    ref: "XR-8P2N5V",
    customer: "Kavya Rao",
    phone: "+91 97410 22890",
    fileName: "Notes-ch4.pdf",
    fileKind: "pdf",
    extraFiles: 3,
    size: "6.4 MB",
    time: "18 min ago",
    status: "COMPLETED",
  },
];

const INCOMING_ORDERS: Omit<PreviewOrder, "isNewArrival" | "time">[] = [
  {
    ref: "XR-9V3T1K",
    customer: "Rohan Kulkarni",
    phone: "+91 99104 55218",
    fileName: "Resume.pdf",
    fileKind: "pdf",
    extraFiles: 0,
    size: "1.2 MB",
    status: "NEW",
    unviewed: true,
  },
  {
    ref: "XR-2H8D6N",
    customer: "Sneha Patel",
    phone: "+91 98452 60931",
    fileName: "Forms-26.pdf",
    fileKind: "pdf",
    extraFiles: 2,
    size: "2.1 MB",
    status: "NEW",
    unviewed: true,
  },
  {
    ref: "XR-5C7W4J",
    customer: "Vikram Iyer",
    phone: "+91 97654 11802",
    fileName: "Passport.jpg",
    fileKind: "img",
    extraFiles: 1,
    size: "1.4 MB",
    status: "NEW",
    unviewed: true,
  },
];

const QR_MODULES: ReadonlyArray<readonly [number, number]> = [
  [8, 0],
  [10, 0],
  [12, 0],
  [8, 1],
  [9, 1],
  [11, 1],
  [9, 2],
  [10, 2],
  [12, 2],
  [8, 3],
  [12, 3],
  [8, 4],
  [10, 4],
  [11, 4],
  [9, 5],
  [11, 5],
  [12, 5],
  [8, 6],
  [10, 6],
  [12, 6],
  [0, 8],
  [2, 8],
  [3, 8],
  [5, 8],
  [6, 8],
  [8, 8],
  [9, 8],
  [11, 8],
  [13, 8],
  [15, 8],
  [17, 8],
  [19, 8],
  [20, 8],
  [1, 9],
  [4, 9],
  [6, 9],
  [7, 9],
  [10, 9],
  [12, 9],
  [14, 9],
  [16, 9],
  [18, 9],
  [20, 9],
  [0, 10],
  [1, 10],
  [3, 10],
  [5, 10],
  [8, 10],
  [11, 10],
  [13, 10],
  [15, 10],
  [17, 10],
  [19, 10],
  [2, 11],
  [4, 11],
  [6, 11],
  [9, 11],
  [10, 11],
  [12, 11],
  [14, 11],
  [16, 11],
  [18, 11],
  [20, 11],
  [0, 12],
  [2, 12],
  [5, 12],
  [7, 12],
  [8, 12],
  [11, 12],
  [13, 12],
  [15, 12],
  [16, 12],
  [19, 12],
  [8, 13],
  [10, 13],
  [12, 13],
  [14, 13],
  [17, 13],
  [18, 13],
  [20, 13],
  [9, 14],
  [11, 14],
  [13, 14],
  [15, 14],
  [16, 14],
  [19, 14],
  [8, 15],
  [9, 15],
  [12, 15],
  [14, 15],
  [17, 15],
  [18, 15],
  [20, 15],
  [8, 16],
  [10, 16],
  [11, 16],
  [13, 16],
  [15, 16],
  [16, 16],
  [19, 16],
  [8, 17],
  [12, 17],
  [14, 17],
  [16, 17],
  [17, 17],
  [18, 17],
  [20, 17],
  [9, 18],
  [10, 18],
  [13, 18],
  [15, 18],
  [17, 18],
  [19, 18],
  [8, 19],
  [11, 19],
  [12, 19],
  [14, 19],
  [16, 19],
  [18, 19],
  [20, 19],
  [9, 20],
  [10, 20],
  [12, 20],
  [15, 20],
  [17, 20],
  [19, 20],
  [20, 20],
];

const NEXT_STATUS: Record<OrderStatus, OrderStatus> = {
  NEW: "PRINTING",
  PRINTING: "COMPLETED",
  COMPLETED: "NEW",
};

function SampleQrGraphic() {
  return (
    <svg
      viewBox="0 0 21 21"
      className="h-24 w-24 shrink-0 sm:h-28 sm:w-28"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <rect width="21" height="21" fill="#FFFFFF" />
      <path
        fill="#111318"
        d="M0 0h7v7H0V0zm1 1v5h5V1H1zm1 1h3v3H2V2zM14 0h7v7h-7V0zm1 1v5h5V1h-5zm1 1h3v3h-3V2zM0 14h7v7H0v-7zm1 1v5h5v-5H1zm1 1h3v3H2v-3z"
      />
      {QR_MODULES.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#111318" />
      ))}
    </svg>
  );
}

function InteractiveStatusBadge({
  status,
  onClick,
  orderRef,
}: {
  status: OrderStatus;
  onClick: () => void;
  orderRef: string;
}) {
  const styles =
    status === "NEW"
      ? "bg-[#DBEAFE] text-[#1E40AF] hover:bg-[#BFDBFE]"
      : status === "PRINTING"
        ? "bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]"
        : "bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]";

  const label = status === "NEW" ? "New" : status === "PRINTING" ? "Printing" : "Completed";
  const nextLabel = status === "NEW" ? "Printing" : status === "PRINTING" ? "Completed" : "New";

  return (
    <button
      key={status}
      type="button"
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      title={`Change ${orderRef} status to ${nextLabel}`}
      aria-label={`${orderRef} status is ${label}. Click to change to ${nextLabel}`}
      className={`qx-stamp-in inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 focus-visible:outline-none active:scale-[0.95] ${styles}`}
    >
      {status === "NEW" ? (
        <CircleDot className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : status === "PRINTING" ? (
        <Printer className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <CircleCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  );
}

export function HeroCounterPreview() {
  const [orders, setOrders] = useState<PreviewOrder[]>(INITIAL_ORDERS);
  const [todayCount, setTodayCount] = useState(3);
  const [scanIndex, setScanIndex] = useState(0);
  const [scanPulseKey, setScanPulseKey] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ key: number; text: string } | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [viewMode, setViewMode] = useState<"iso" | "flat">("iso");

  const [isDragging3D, setIsDragging3D] = useState(false);
  const dragOriginRef = useRef({ clientX: 0, clientY: 0, baseRx: 3, baseRy: -7 });
  const baseAnglesRef = useRef({ rx: 3, ry: -7 });

  const spring = useSpringPair(3, -7, { stiffness: 120, damping: 16 });
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      for (const id of activeTimers) window.clearTimeout(id);
    };
  }, []);

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const switchViewMode = (mode: "iso" | "flat") => {
    setViewMode(mode);
    const rx = mode === "iso" ? 3 : 0;
    const ry = mode === "iso" ? -7 : 0;
    baseAnglesRef.current = { rx, ry };
    spring.setTarget(rx, ry);
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    if (isDragging3D) {
      const dx = e.clientX - dragOriginRef.current.clientX;
      const dy = e.clientY - dragOriginRef.current.clientY;
      const nextRy = Math.max(-18, Math.min(18, dragOriginRef.current.baseRy + dx * 0.09));
      const nextRx = Math.max(-12, Math.min(14, dragOriginRef.current.baseRx - dy * 0.07));
      baseAnglesRef.current = { rx: nextRx, ry: nextRy };
      spring.setTarget(nextRx, nextRy);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    spring.setTarget(baseAnglesRef.current.rx - ny * 5, baseAnglesRef.current.ry + nx * 6);
  };

  const handleStagePointerLeave = () => {
    if (!isDragging3D) {
      spring.setTarget(baseAnglesRef.current.rx, baseAnglesRef.current.ry);
    }
  };

  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging3D(true);
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      baseRx: baseAnglesRef.current.rx,
      baseRy: baseAnglesRef.current.ry,
    };
  };

  const handleStagePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging3D(false);
  };

  const handleSimulateScan = () => {
    if (isScanning) return;
    const nextTemplate = INCOMING_ORDERS[scanIndex % INCOMING_ORDERS.length];
    if (!nextTemplate) return;

    setIsScanning(true);
    setHasInteracted(true);
    setScanPulseKey((k) => k + 1);

    const uniqueRef =
      scanIndex < INCOMING_ORDERS.length
        ? nextTemplate.ref
        : `${nextTemplate.ref.slice(0, 7)}${((scanIndex + 2) % 9) + 1}K`.slice(0, 9);

    scheduleTimer(() => {
      const arrivedOrder: PreviewOrder = {
        ...nextTemplate,
        ref: uniqueRef,
        time: "Just now",
        isNewArrival: true,
      };
      setOrders((prev) => [arrivedOrder, ...prev.slice(0, 2)]);
      setTodayCount((c) => c + 1);
      setScanIndex((idx) => idx + 1);
      setToastMsg({ key: Date.now(), text: `New order ${uniqueRef} received` });
      setIsScanning(false);
    }, 620);

    scheduleTimer(() => {
      setToastMsg(null);
    }, 3000);
  };

  const handleCycleStatus = (ref: string) => {
    setHasInteracted(true);
    setOrders((prev) =>
      prev.map((order) => {
        if (order.ref !== ref) return order;
        const nextStatus = NEXT_STATUS[order.status];
        return {
          ...order,
          status: nextStatus,
          unviewed: nextStatus === "NEW",
          isNewArrival: false,
        };
      }),
    );
  };

  const handleReset = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    setOrders(INITIAL_ORDERS);
    setTodayCount(3);
    setScanIndex(0);
    setIsScanning(false);
    setToastMsg(null);
    setHasInteracted(false);
    switchViewMode("iso");
  };

  return (
    <div
      className="relative mx-auto w-full max-w-[700px] lg:ml-auto"
      aria-label="Interactive 3D preview of the QR Xerox counter order queue and acrylic shop QR standee"
    >
      {/* 3D Controls toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-[#121721]/90 p-1">
          <button
            type="button"
            onClick={() => switchViewMode("iso")}
            className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none ${
              viewMode === "iso" ? "bg-white text-[#0A0D12]" : "text-[#B4BCC9] hover:text-white"
            }`}
          >
            <Box className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>3D Stage</span>
          </button>
          <button
            type="button"
            onClick={() => switchViewMode("flat")}
            className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none ${
              viewMode === "flat" ? "bg-white text-[#0A0D12]" : "text-[#B4BCC9] hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Front View</span>
          </button>
        </div>

        {toastMsg ? (
          <div
            key={toastMsg.key}
            role="status"
            aria-live="polite"
            className="qx-toast-pop inline-flex items-center gap-1.5 rounded-lg border border-white/18 bg-[#1E293B] px-3 py-1.5 text-[11px] font-medium text-white shadow-[0_8px_20px_rgba(0,0,0,0.4)]"
          >
            <Check className="h-3.5 w-3.5 text-[#60A5FA]" strokeWidth={2} aria-hidden="true" />
            <span>{toastMsg.text}</span>
          </div>
        ) : (
          <span className="hidden items-center gap-1.5 text-[12px] text-[#8B95A6] sm:inline-flex">
            <Move3d className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            Drag stage to orbit · Click QR to send order
          </span>
        )}
      </div>

      {/* 3D Perspective Container */}
      <div
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className={`qx-3d-perspective relative ${isDragging3D ? "cursor-grabbing" : "cursor-grab"}`}
      >
        <div
          className="qx-3d-preserve relative pb-2 lg:pb-40 lg:pl-24"
          style={{
            transform: `rotateX(${spring.x.toFixed(2)}deg) rotateY(${spring.y.toFixed(2)}deg)`,
          }}
        >
          {/* Animated transfer arc bridging poster -> queue on desktop */}
          {scanPulseKey > 0 ? (
            <svg
              key={scanPulseKey}
              viewBox="0 0 120 72"
              className="qx-3d-plane-front pointer-events-none absolute bottom-32 left-48 z-30 hidden h-[72px] w-[120px] overflow-visible lg:block"
              aria-hidden="true"
            >
              <path
                d="M 8 60 Q 48 10 108 16"
                fill="none"
                stroke="#60A5FA"
                strokeWidth="2"
                strokeLinecap="round"
                className="qx-transfer-path"
              />
              <circle r="4" fill="#60A5FA" className="qx-packet" />
            </svg>
          ) : null}

          {/* MID PLANE: Counter Queue Screen */}
          <div className="qx-3d-plane-mid relative overflow-hidden rounded-2xl border border-white/15 bg-[#FFFFFF] text-[#111318] shadow-[0_28px_60px_-18px_rgba(0,0,0,0.65),0_0_0_1px_rgba(255,255,255,0.08)]">
            {/* Window top bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111318]/8 bg-[#F8F8F6] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#111318] text-xs font-medium text-white">
                  LX
                </span>
                <div>
                  <p className="text-[13px] leading-tight font-semibold text-[#111318]">
                    Lakshmi Xerox
                  </p>
                  <p className="text-[11px] leading-tight text-[#636975]">Counter queue</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {hasInteracted ? (
                  <button
                    type="button"
                    onClick={handleReset}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#636975] transition-colors hover:bg-[#ECEAE2] hover:text-[#111318] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                    Reset
                  </button>
                ) : null}
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-medium text-[#166534]">
                  Live
                </span>
                <span
                  key={todayCount}
                  data-testid="hero-today-count"
                  className="qx-mono qx-number-tick inline-block text-[11px] font-medium text-[#4C525E]"
                >
                  {todayCount} today
                </span>
              </div>
            </div>

            {/* Column header */}
            <div className="hidden items-center gap-4 border-b border-[#111318]/8 bg-[#F7F6F2] px-5 py-2.5 text-[11px] font-medium text-[#636975] sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_108px]">
              <span>Order</span>
              <span>Customer</span>
              <span>Files</span>
              <span className="text-right">Status</span>
            </div>

            {/* Order rows */}
            <div className="divide-y divide-[#111318]/8">
              {orders.map((order) => (
                <div
                  key={order.ref}
                  className={`relative grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-200 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_108px] sm:items-center sm:gap-4 ${
                    order.isNewArrival
                      ? "qx-row-arrive"
                      : order.unviewed
                        ? "bg-[#DBEAFE]/35"
                        : "bg-white hover:bg-[#FAF9F6]"
                  }`}
                >
                  <div className="flex min-w-0 items-center justify-between sm:block">
                    <p className="qx-mono text-[13px] font-medium text-[#111318]">{order.ref}</p>
                    <p className="text-[11px] text-[#636975] sm:mt-0.5">{order.time}</p>
                  </div>

                  <div className="min-w-0">
                    <p
                      className={`truncate text-[13px] text-[#111318] ${
                        order.unviewed ? "font-semibold" : "font-medium"
                      }`}
                    >
                      {order.customer}
                    </p>
                    <p className="qx-mono mt-0.5 truncate text-[11px] text-[#636975]">
                      {order.phone}
                    </p>
                  </div>

                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#ECEAE2] text-[#4C525E]">
                      {order.fileKind === "pdf" ? (
                        <FileText className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                      ) : (
                        <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-medium text-[#111318]">
                        {order.fileName}
                        {order.extraFiles > 0 ? (
                          <span className="qx-mono ml-1 text-[11px] font-normal text-[#636975]">
                            +{order.extraFiles}
                          </span>
                        ) : null}
                      </p>
                      <p className="qx-mono text-[11px] text-[#636975]">{order.size}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center sm:justify-end">
                    <InteractiveStatusBadge
                      status={order.status}
                      orderRef={order.ref}
                      onClick={() => handleCycleStatus(order.ref)}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Footer strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#111318]/8 bg-[#F8F8F6] px-5 py-3 text-[11px] text-[#636975] lg:pl-44">
              <span>Click any status pill to advance</span>
              <span className="qx-mono">Interactive demo</span>
            </div>
          </div>

          {/* FRONT PLANE (Z=56px): Physical 3D Beveled Acrylic QR Counter Standee */}
          <div className="qx-3d-plane-front mt-5 lg:absolute lg:bottom-0 lg:left-0 lg:mt-0 lg:w-[186px]">
            <button
              type="button"
              onClick={handleSimulateScan}
              onPointerDown={(e) => e.stopPropagation()}
              disabled={isScanning}
              data-testid="simulate-scan-btn"
              aria-label="Simulate a customer scanning the sample QR standee to send a print order"
              className="qx-crop-light group relative flex w-full cursor-pointer items-center gap-4 rounded-2xl border border-white/50 bg-[#FFFFFF] p-4 text-left shadow-[0_24px_50px_-10px_rgba(0,0,0,0.65),0_4px_0_0_#CBD5E1,0_0_0_1px_rgba(255,255,255,0.2)] transition-[transform,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0D12] focus-visible:outline-none active:translate-y-0.5 active:scale-[0.98] disabled:cursor-wait sm:p-5 lg:-rotate-3 lg:flex-col lg:items-center lg:gap-2.5 lg:p-4 lg:text-center lg:hover:-translate-y-1 lg:hover:rotate-0"
            >
              <div className="relative shrink-0 overflow-hidden rounded-[10px] border border-[#111318]/10 bg-white p-2">
                <SampleQrGraphic />
                <span
                  key={scanPulseKey}
                  aria-hidden="true"
                  className={`pointer-events-none absolute right-1 left-1 h-[2.5px] rounded-full bg-[#2563EB] ${
                    scanPulseKey === 0 ? "qx-scan-once top-1" : "qx-scan-active top-1"
                  }`}
                />
              </div>

              <div className="min-w-0 flex-1 lg:w-full">
                <p className="text-[11px] font-medium text-[#636975]">Sample counter QR</p>
                <p className="mt-0.5 text-[16px] leading-tight font-semibold tracking-[-0.01em] text-[#111318]">
                  Lakshmi Xerox
                </p>
                <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-[8px] bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-medium text-white transition-colors duration-150 group-hover:bg-[#1E40AF]">
                  <ScanLine
                    className="h-3.5 w-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{isScanning ? "Sending..." : "Simulate scan"}</span>
                </span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
