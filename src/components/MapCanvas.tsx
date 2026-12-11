import { useEffect, useMemo, useRef } from 'react';
import maplibregl, { type Map as MLMap, type Marker } from 'maplibre-gl';
import { registerMap } from '../lib/mapRegistry';
import { useApp } from '../state/AppProvider';
import { getGraph, graphGeoJSON } from '../lib/graph';
import { predictAll, LEVEL_COLOR } from '../lib/traffic';
import { INCIDENT_META } from '../lib/incidents';
import type { Incident } from '../lib/types';

const emptyFC: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

function buildRouteFC(coords: [number, number][], color: string): GeoJSON.FeatureCollection {
  if (!coords.length) return emptyFC;
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { color },
        geometry: { type: 'LineString', coordinates: coords },
      },
    ],
  };
}

function buildAltsFC(
  routes: { coords: [number, number][]; key: string }[],
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: routes
      .filter((r) => r.coords.length > 1)
      .map((r) => ({
        type: 'Feature' as const,
        properties: { key: r.key },
        geometry: { type: 'LineString' as const, coordinates: r.coords },
      })),
  };
}

function buildIncidentFC(incidents: Incident[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: incidents
      .filter((i) => i.status !== 'rejected' && i.status !== 'resolved')
      .map((i) => ({
        type: 'Feature' as const,
        properties: {
          id: i.id,
          color: INCIDENT_META[i.category].color,
          status: i.status,
          category: INCIDENT_META[i.category].label,
          description: i.description,
          road: i.roadName ?? '',
        },
        geometry: { type: 'Point' as const, coordinates: [i.lng, i.lat] },
      })),
  };
}

export default function MapCanvas({ active }: { active: boolean }) {
  const {
    theme,
    region,
    regionId,
    graph: _graph,
    routes,
    selectedRoute,
    destination,
    origin,
    incidents,
    incidentsOn,
    trafficOn,
    routeVisible,
    mapStyle,
    horizon,
    now,
    handleMapClick,
    pickMode,
    drive,
    online,
    setView,
  } = useApp();

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const loadedRef = useRef(false);
  const originMarker = useRef<Marker | null>(null);
  const destMarker = useRef<Marker | null>(null);
  const vehicleMarker = useRef<Marker | null>(null);
  const pickModeRef = useRef(pickMode);
  const clickRef = useRef(handleMapClick);

  pickModeRef.current = pickMode;
  clickRef.current = handleMapClick;

  const graph = useMemo(() => getGraph(), []);

  const predictions = useMemo(
    () => predictAll(graph, now, horizon),
    [graph, now, horizon],
  );

  const trafficFC = useMemo<GeoJSON.FeatureCollection>(() => {
    const features: GeoJSON.Feature[] = [];
    for (const edge of Object.values(graph.edges)) {
      const pred = predictions[edge.id];
      if (!pred) continue;
      if (pred.congestion < 0.2 && !edge.intercity) continue;
      const a = graph.nodes[edge.from];
      const b = graph.nodes[edge.to];
      features.push({
        type: 'Feature',
        properties: {
          color: LEVEL_COLOR[pred.level],
          cls: edge.cls,
          name: edge.name,
          congestion: pred.congestion,
          speed: pred.speedKmh,
          confidence: pred.confidence,
          level: pred.level,
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [a.lng, a.lat],
            [b.lng, b.lat],
          ],
        },
      });
    }
    return { type: 'FeatureCollection', features };
  }, [graph, predictions]);

  /* init map once --------------------------------------------------- */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 19,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [
          { id: 'background', type: 'background', paint: { 'background-color': '#101114' } },
          {
            id: 'osm',
            type: 'raster',
            source: 'osm',
            paint: {
              'raster-brightness-max': 0.74,
              'raster-brightness-min': 0.03,
              'raster-saturation': -0.3,
              'raster-contrast': 0.04,
            },
          },
        ],
      } as maplibregl.StyleSpecification,
      center: region.center,
      zoom: 12,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      maxZoom: 17.5,
      minZoom: 5,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.doubleClickZoom.disable();

    map.on('load', () => {
      map.setLayoutProperty(
        'osm',
        'visibility',
        online && mapStyle === 'standard' ? 'visible' : 'none',
      );
      map.addSource('graph-base', { type: 'geojson', data: graphGeoJSON(graph) });
      map.addLayer({
        id: 'graph-casing',
        type: 'line',
        source: 'graph-base',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': 'rgba(8,10,14,0.55)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 14, 3, 17, 6],
        },
      });
      map.addLayer({
        id: 'graph-line',
        type: 'line',
        source: 'graph-base',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': [
            'match',
            ['get', 'cls'],
            'expressway', 'rgba(150,160,178,0.6)',
            'highway', 'rgba(142,152,170,0.5)',
            'arterial', 'rgba(122,131,148,0.42)',
            'collector', 'rgba(104,112,127,0.34)',
            'narrow', 'rgba(90,97,111,0.24)',
            'rgba(78,84,96,0.2)',
          ],
          'line-width': [
            'match',
            ['get', 'cls'],
            'expressway', 3.6,
            'highway', 3,
            'arterial', 2.4,
            'collector', 1.7,
            'narrow', 1.2,
            1,
          ],
        },
      });

      map.addSource('traffic', { type: 'geojson', data: emptyFC });
      map.addLayer({
        id: 'traffic-glow',
        type: 'line',
        source: 'traffic',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 7, 17, 12],
          'line-opacity': 0.18,
          'line-blur': 4,
        },
      });
      map.addLayer({
        id: 'traffic-line',
        type: 'line',
        source: 'traffic',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.4, 14, 3.6, 17, 6],
          'line-opacity': 0.85,
        },
      });

      map.addSource('routes-alt', { type: 'geojson', data: emptyFC });
      map.addLayer({
        id: 'routes-alt-line',
        type: 'line',
        source: 'routes-alt',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': 'rgba(180,190,205,0.55)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 14, 4, 17, 6],
          'line-dasharray': [2, 2],
          'line-opacity': 0.55,
        },
      });

      map.addSource('route', { type: 'geojson', data: emptyFC });
      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#0b0d10',
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 7, 14, 13, 17, 20],
          'line-opacity': 0.72,
        },
      });
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4.5, 14, 8, 17, 13],
        },
      });
      map.addLayer({
        id: 'route-highlight',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': 'rgba(255,255,255,0.55)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 14, 1.6, 17, 2.4],
          'line-opacity': 0.5,
        },
      });

      map.addSource('incidents', { type: 'geojson', data: emptyFC });
      map.addLayer({
        id: 'incident-halo',
        type: 'circle',
        source: 'incidents',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 8, 14, 15],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.18,
        },
      });
      map.addLayer({
        id: 'incident-dot',
        type: 'circle',
        source: 'incidents',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4.5, 14, 7.5],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.6,
        },
      });

      map.on('mouseenter', 'incident-dot', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'incident-dot', () => {
        map.getCanvas().style.cursor = pickModeRef.current !== 'none' ? 'crosshair' : '';
      });

      map.on('click', (e) => {
        const hits = map.queryRenderedFeatures(e.point, { layers: ['incident-dot'] });
        if (hits.length) {
          const props = hits[0].properties ?? {};
          const popup = new maplibregl.Popup({ closeButton: true, offset: 14, maxWidth: '260px' })
            .setLngLat(e.lngLat)
            .setDOMContent(incidentPopup(props));
          popup.addTo(map);
          return;
        }
        if (pickModeRef.current === 'none') {
          const roads = map.queryRenderedFeatures(e.point, { layers: ['traffic-line'] });
          if (roads.length) {
            const props = roads[0].properties ?? {};
            const popup = new maplibregl.Popup({ closeButton: true, offset: 12, maxWidth: '250px' })
              .setLngLat(e.lngLat)
              .setDOMContent(roadPopup(props, () => clickRef.current(e.lngLat.lat, e.lngLat.lng)));
            popup.addTo(map);
            return;
          }
        }
        clickRef.current(e.lngLat.lat, e.lngLat.lng);
      });

      const applyData = () => {
        (map.getSource('traffic') as maplibregl.GeoJSONSource | undefined)?.setData(trafficFC);
        const main = selectedRoute?.available
          ? buildRouteFC(selectedRoute.coords, selectedRoute.color)
          : emptyFC;
        (map.getSource('route') as maplibregl.GeoJSONSource | undefined)?.setData(main);
        (map.getSource('routes-alt') as maplibregl.GeoJSONSource | undefined)?.setData(
          buildAltsFC(routes.filter((r) => r.available && r.key !== selectedRoute?.key)),
        );
        (map.getSource('incidents') as maplibregl.GeoJSONSource | undefined)?.setData(
          buildIncidentFC(incidents),
        );
      };
      applyData();

      loadedRef.current = true;
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);
    mapRef.current = map;
    registerMap(map);

    return () => {
      ro.disconnect();
      registerMap(null);
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
      originMarker.current = null;
      destMarker.current = null;
      vehicleMarker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* paint/theme + offline -------------------------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    if (theme === 'light') {
      map.setPaintProperty('osm', 'raster-brightness-max', 1);
      map.setPaintProperty('osm', 'raster-saturation', -0.06);
      map.setPaintProperty('osm', 'raster-contrast', 0);
      map.setPaintProperty('osm', 'raster-brightness-min', 0);
      map.setPaintProperty('background', 'background-color', '#f2f0ea');
    } else {
      map.setPaintProperty('osm', 'raster-brightness-max', 0.74);
      map.setPaintProperty('osm', 'raster-saturation', -0.3);
      map.setPaintProperty('osm', 'raster-contrast', 0.04);
      map.setPaintProperty('osm', 'raster-brightness-min', 0.03);
      map.setPaintProperty('background', 'background-color', '#101114');
    }
    if (map.getLayer('osm')) {
      map.setLayoutProperty(
        'osm',
        'visibility',
        online && mapStyle === 'standard' ? 'visible' : 'none',
      );
    }
  }, [theme, online, mapStyle]);

  /* update traffic --------------------------------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    (map.getSource('traffic') as maplibregl.GeoJSONSource | undefined)?.setData(trafficFC);
    if (map.getLayer('traffic-line')) {
      map.setLayoutProperty('traffic-line', 'visibility', trafficOn ? 'visible' : 'none');
      map.setLayoutProperty('traffic-glow', 'visibility', trafficOn ? 'visible' : 'none');
    }
  }, [trafficFC, trafficOn]);

  /* update routes ---------------------------------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const main = selectedRoute?.available
      ? buildRouteFC(selectedRoute.coords, selectedRoute.color)
      : emptyFC;
    (map.getSource('route') as maplibregl.GeoJSONSource | undefined)?.setData(main);
    const alts = routes.filter((r) => r.available && r.key !== selectedRoute?.key);
    (map.getSource('routes-alt') as maplibregl.GeoJSONSource | undefined)?.setData(buildAltsFC(alts));
    if (map.getLayer('route-line')) {
      const visibility = selectedRoute?.available && routeVisible ? 'visible' : 'none';
      for (const id of ['route-line', 'route-casing', 'route-highlight']) {
        map.setLayoutProperty(id, 'visibility', visibility);
      }
    }
  }, [selectedRoute, routes, routeVisible]);

  /* update incidents ------------------------------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    (map.getSource('incidents') as maplibregl.GeoJSONSource | undefined)?.setData(
      buildIncidentFC(incidents),
    );
    if (map.getLayer('incident-dot')) {
      const v = incidentsOn ? 'visible' : 'none';
      map.setLayoutProperty('incident-dot', 'visibility', v);
      map.setLayoutProperty('incident-halo', 'visibility', v);
    }
  }, [incidents, incidentsOn]);

  /* origin / destination markers ------------------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!originMarker.current) {
      const el = document.createElement('div');
      el.className = 'chol-marker';
      el.style.width = '18px';
      el.style.height = '18px';
      el.style.background = 'var(--ok)';
      el.style.borderColor = '#fff';
      el.title = 'Starting point';
      originMarker.current = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([origin.lng, origin.lat])
        .addTo(map);
    } else {
      originMarker.current.setLngLat([origin.lng, origin.lat]);
    }
  }, [origin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!destination) {
      destMarker.current?.remove();
      destMarker.current = null;
      return;
    }
    if (!destMarker.current) {
      const el = document.createElement('div');
      el.className = 'chol-marker';
      el.style.width = '24px';
      el.style.height = '24px';
      el.style.background = 'var(--accent)';
      el.style.borderColor = '#fff';
      el.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#101114" stroke-width="3"><path d="M12 21s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12Z"/><circle cx="12" cy="9" r="2.4" fill="#101114"/></svg>';
      destMarker.current = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([destination.lng, destination.lat])
        .addTo(map);
    } else {
      destMarker.current.setLngLat([destination.lng, destination.lat]);
    }
  }, [destination]);

  /* vehicle marker --------------------------------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!drive) {
      vehicleMarker.current?.remove();
      vehicleMarker.current = null;
      return;
    }
    if (!vehicleMarker.current) {
      const el = document.createElement('div');
      el.className = 'chol-vehicle';
      el.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#101114" stroke-width="2.2"><path d="M5 16l1.4-5.2A2 2 0 0 1 8.3 9h7.4a2 2 0 0 1 1.9 1.8L19 16"/><path d="M4 16h16v3H4z"/><circle cx="7.5" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/></svg>';
      vehicleMarker.current = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([drive.position.lng, drive.position.lat])
        .addTo(map);
    } else {
      vehicleMarker.current.setLngLat([drive.position.lng, drive.position.lat]);
    }
    if (drive.active) map.easeTo({ center: [drive.position.lng, drive.position.lat], duration: 650 });
  }, [drive]);

  /* cursor for pick mode --------------------------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = pickMode !== 'none' ? 'crosshair' : '';
  }, [pickMode]);

  /* fit to route / region -------------------------------------------- */
  const fitKey = `${selectedRoute?.key ?? ''}-${selectedRoute?.coords.length ?? 0}-${destination?.id ?? ''}-${regionId}`;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const mobile = window.innerWidth < 768;
    const padding = {
      top: mobile ? 110 : 130,
      right: mobile ? 30 : window.innerWidth >= 1280 ? 400 : 100,
      bottom: mobile ? 210 : 90,
      left: mobile ? 30 : 70,
    };
    if (selectedRoute?.available && selectedRoute.coords.length > 1) {
      let w = 180;
      let s = 90;
      let e = -180;
      let n = -90;
      for (const [lng, lat] of selectedRoute.coords) {
        w = Math.min(w, lng);
        s = Math.min(s, lat);
        e = Math.max(e, lng);
        n = Math.max(n, lat);
      }
      map.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding, duration: 900, maxZoom: 15 },
      );
    } else if (destination) {
      map.easeTo({ center: [destination.lng, destination.lat], zoom: 13.2, duration: 700 });
    } else {
      map.easeTo({ center: region.center, zoom: 12, duration: 700 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  /* resize when returning to map ------------------------------------- */
  useEffect(() => {
    if (active) {
      window.setTimeout(() => mapRef.current?.resize(), 60);
    }
  }, [active]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="absolute inset-0" />
      {pickMode !== 'none' && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2 rounded-full border border-accent/40 bg-accentSoft px-4 py-2 text-[11.5px] font-semibold text-accent backdrop-blur animate-fade-up">
          Tap the map to set {pickMode === 'incident' ? 'the incident location' : `the ${pickMode}`}
        </div>
      )}
      {!online && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 z-20 -translate-x-1/2 rounded-full border border-warn/40 bg-warn/10 px-4 py-2 text-[11px] font-semibold text-warn backdrop-blur md:bottom-6">
          Offline — showing local road graph · base tiles may be cached
        </div>
      )}
      <button
        onClick={() => setView('map')}
        className="absolute bottom-4 left-4 z-20 hidden rounded-lg px-2 py-1 text-[10px] font-medium text-muted/70 hover:text-fg md:block"
      >
        TRAFFICMIND AI map · demo road graph
      </button>
    </div>
  );
}

function roadPopup(props: Record<string, unknown>, routeHere: () => void): HTMLElement {
  const wrap = document.createElement('div');
  const title = document.createElement('div');
  title.textContent = String(props.name ?? 'Modelled road');
  title.style.fontWeight = '700';
  title.style.marginBottom = '4px';
  title.style.color = 'var(--fg)';

  const congestion = Math.round(Number(props.congestion ?? 0) * 100);
  const speed = Math.round(Number(props.speed ?? 0));
  const confidence = Math.round(Number(props.confidence ?? 0) * 100);
  const level = String(props.level ?? 'low');
  const levelColor: Record<string, string> = {
    low: '#22C55E',
    moderate: '#F59E0B',
    heavy: '#FF9A3D',
    severe: '#EF4444',
  };

  const meta = document.createElement('div');
  meta.textContent = `${String(props.cls ?? 'road')} · ${congestion}% load · ${speed} km/h`;
  meta.style.color = 'var(--muted)';

  const status = document.createElement('div');
  status.textContent = `${level} predicted · ${confidence}% confidence`;
  status.style.marginTop = '3px';
  status.style.fontSize = '10px';
  status.style.color = levelColor[level] ?? 'var(--muted)';
  status.style.textTransform = 'capitalize';

  const btn = document.createElement('button');
  btn.textContent = 'Route to here';
  btn.style.marginTop = '8px';
  btn.style.border = '1px solid rgba(255,122,26,0.4)';
  btn.style.background = 'rgba(255,122,26,0.12)';
  btn.style.color = 'var(--accent)';
  btn.style.borderRadius = '8px';
  btn.style.padding = '4px 8px';
  btn.style.fontSize = '10px';
  btn.style.fontWeight = '700';
  btn.style.cursor = 'pointer';
  btn.addEventListener('click', routeHere);

  wrap.append(title, meta, status, btn);
  return wrap;
}

function incidentPopup(props: Record<string, unknown>): HTMLElement {
  const wrap = document.createElement('div');
  const title = document.createElement('div');
  title.textContent = `${String(props.category ?? 'Incident')} · ${String(props.status ?? '')}`;
  title.style.fontWeight = '700';
  title.style.marginBottom = '4px';
  title.style.color = String(props.color ?? 'inherit');
  const body = document.createElement('div');
  body.textContent = String(props.description ?? '');
  body.style.color = 'var(--muted)';
  const road = document.createElement('div');
  road.textContent = String(props.road ?? '');
  road.style.marginTop = '6px';
  road.style.fontSize = '10px';
  road.style.color = 'var(--muted)';
  wrap.append(title, body, road);
  return wrap;
}
