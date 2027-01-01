// SpaceMatch Maps (same as the live Hub's /maps): the interactive Chicago & suburbs map plus six 24x36 wall
// posters (Chicago grid + five suburb regions). Static files in public/maps, thumbnails in public/maps/thumbs.

export const MAP_PAGE = "/maps/chicago-grid.html";

export type SuburbRegion = { id: "north" | "northwest" | "west" | "southwest" | "south"; name: string; sub: string; towns: number };

export const SUBURB_REGIONS: SuburbRegion[] = [
  { id: "north", name: "North Suburbs", sub: "North Shore & Lake County", towns: 40 },
  { id: "northwest", name: "Northwest Suburbs", sub: "NW Cook, Lake, McHenry & Kane", towns: 49 },
  { id: "west", name: "West Suburbs", sub: "West Cook, DuPage & Fox Valley", towns: 65 },
  { id: "southwest", name: "Southwest Suburbs", sub: "SW Cook & Will County", towns: 35 },
  { id: "south", name: "South Suburbs", sub: "South Cook & eastern Will", towns: 34 },
];

/** Poster PDF for "chicago" or a suburb region id. */
export const posterUrl = (id: "chicago" | SuburbRegion["id"]) =>
  id === "chicago"
    ? "/maps/SpaceMatch_Chicago_Grid_Map_24x36.pdf"
    : `/maps/SpaceMatch_${id[0].toUpperCase()}${id.slice(1)}_Suburbs_Map_24x36.pdf`;

/** File name the poster PDF is saved as when downloaded, e.g. "SpaceMatch North Suburbs Map 24x36.pdf". */
export const posterFileName = (id: "chicago" | SuburbRegion["id"]) =>
  id === "chicago" ? "SpaceMatch Chicago Grid Map 24x36.pdf" : `SpaceMatch ${SUBURB_REGIONS.find(r => r.id === id)!.name} Map 24x36.pdf`;

export const thumbUrl = (id: "chicago" | SuburbRegion["id"]) => `/maps/thumbs/${id}.jpg`;
