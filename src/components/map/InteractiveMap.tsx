"use client";

import React, { useEffect, useRef } from "react";
import type LType from "leaflet";
import { DEFAULT_MAP_CENTER } from "@/lib/constants";
import type { Item } from "@/types/database";

interface InteractiveMapProps {
  items: Item[];
  heightClass?: string;
  selectable?: boolean;
  selectedLat?: number | null;
  selectedLng?: number | null;
  onSelectCoordinates?: (lat: number, lng: number) => void;
}

export function InteractiveMap({
  items,
  heightClass = "h-[380px]",
  selectable = false,
  selectedLat,
  selectedLng,
  onSelectCoordinates,
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const markerLayerRef = useRef<LType.LayerGroup | null>(null);

  useEffect(() => {
    let mounted = true;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;

      if (!mounted || !containerRef.current) return;

      const initialLat =
        selectedLat ??
        items.find((i) => typeof i.approx_lat === "number")?.approx_lat ??
        DEFAULT_MAP_CENTER.lat;
      const initialLng =
        selectedLng ??
        items.find((i) => typeof i.approx_lng === "number")?.approx_lng ??
        DEFAULT_MAP_CENTER.lng;

      const map = L.map(containerRef.current, {
        center: [initialLat, initialLng],
        zoom: 12,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
        maxZoom: 19,
      }).addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      mapRef.current = map;
      markerLayerRef.current = layerGroup;

      if (selectable && onSelectCoordinates) {
        map.on("click", (e: LType.LeafletMouseEvent) => {
          onSelectCoordinates(
            Number(e.latlng.lat.toFixed(5)),
            Number(e.latlng.lng.toFixed(5))
          );
        });
      }
    }

    initMap();

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerLayerRef.current = null;
      }
    };
  }, [selectable, onSelectCoordinates]);

  useEffect(() => {
    async function syncMarkers() {
      if (!mapRef.current || !markerLayerRef.current) return;
      const L = (await import("leaflet")).default;
      const layer = markerLayerRef.current;
      layer.clearLayers();

      for (const item of items) {
        if (typeof item.approx_lat !== "number" || typeof item.approx_lng !== "number") {
          continue;
        }
        const color = item.report_type === "lost" ? "#38bdf8" : "#a78bfa";

        // Approximate privacy circle (~450m radius) instead of pinpointing exact address
        L.circle([item.approx_lat, item.approx_lng], {
          radius: 450,
          color,
          fillColor: color,
          fillOpacity: 0.16,
          weight: 1.5,
        })
          .bindPopup(
            `<div style="min-width:160px;">
              <strong style="color:${color};text-transform:uppercase;font-size:11px;">${item.report_type}</strong>
              <div style="font-weight:600;margin-top:2px;">${escapeHtml(item.title)}</div>
              <div style="font-size:12px;color:#94a3b8;margin-top:2px;">${escapeHtml(item.approximate_location)}</div>
              <div style="font-size:11px;color:#cbd5e1;margin-top:4px;">Status: ${escapeHtml(item.status)}</div>
            </div>`
          )
          .addTo(layer);
      }

      if (typeof selectedLat === "number" && typeof selectedLng === "number") {
        L.circleMarker([selectedLat, selectedLng], {
          radius: 8,
          color: "#22d3ee",
          fillColor: "#06b6d4",
          fillOpacity: 0.9,
          weight: 2,
        })
          .bindPopup("Selected approximate area")
          .addTo(layer);
        mapRef.current.setView([selectedLat, selectedLng], 13);
      }
    }

    syncMarkers();
  }, [items, selectedLat, selectedLng]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-950">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-900/80 px-4 py-2 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
            Lost (Approximate Zone)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-400" />
            Found (Approximate Zone)
          </span>
        </div>
        <span>
          {selectable
            ? "Click anywhere on the map to pin approximate zone"
            : "Privacy-protected ~450m radius zones"}
        </span>
      </div>
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
