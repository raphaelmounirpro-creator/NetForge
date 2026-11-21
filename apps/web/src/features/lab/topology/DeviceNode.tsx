import type { DeviceKind } from "@netforge/project";
import type { KonvaEventObject } from "konva/lib/Node";
import { Circle, Group, Line, Rect, Text } from "react-konva";
import type { ThemeColors } from "./useThemeColors";

export const DEVICE_SIZE = 56;
const HALF = DEVICE_SIZE / 2;

/** Pictogrammes originaux, dessinés au trait dans la couleur du texte. */
function Glyph({ kind, color }: { kind: DeviceKind; color: string }) {
  const stroke = { stroke: color, strokeWidth: 2, lineCap: "round" as const, lineJoin: "round" as const };
  if (kind === "pc") {
    return (
      <>
        <Rect x={-15} y={-14} width={30} height={20} cornerRadius={2} {...stroke} />
        <Line points={[0, 6, 0, 12]} {...stroke} />
        <Line points={[-8, 13, 8, 13]} {...stroke} />
      </>
    );
  }
  if (kind === "cloud") {
    // Contrôleur du Cloud Manager : nuage au trait.
    return <Line points={[-15, 9, -18, 2, -13, -4, -7, -4, -3, -10, 5, -11, 9, -5, 15, -4, 18, 3, 14, 9]} closed tension={0.45} {...stroke} />;
  }
  if (kind === "ap") {
    // Point d'accès : boîtier plat, deux ondes au-dessus.
    return (
      <>
        <Rect x={-14} y={4} width={28} height={9} cornerRadius={3} {...stroke} />
        <Circle x={0} y={-2} radius={1.8} fill={color} />
        <Line points={[-6, -6, 0, -10, 6, -6]} tension={0.5} {...stroke} />
        <Line points={[-11, -9, 0, -16, 11, -9]} tension={0.5} {...stroke} />
      </>
    );
  }
  if (kind === "switch") {
    return (
      <>
        <Rect x={-17} y={-8} width={34} height={16} cornerRadius={3} {...stroke} />
        {[-10, -3.5, 3, 9.5].map((x) => (
          <Rect key={x} x={x} y={-3} width={4} height={6} fill={color} />
        ))}
      </>
    );
  }
  if (kind === "olt") {
    // Châssis à cartes, rangée de ports PON.
    return (
      <>
        <Rect x={-17} y={-13} width={34} height={26} cornerRadius={2} {...stroke} />
        <Line points={[-17, -4, 17, -4]} {...stroke} />
        {[-10, -3.5, 3, 9.5].map((x) => (
          <Circle key={x} x={x + 1} y={5} radius={2.2} {...stroke} />
        ))}
      </>
    );
  }
  if (kind === "ont") {
    // Boîtier d'abonné : voyants à gauche, port optique à droite.
    return (
      <>
        <Rect x={-16} y={-9} width={32} height={18} cornerRadius={4} {...stroke} />
        <Circle x={-9} y={0} radius={1.5} fill={color} />
        <Circle x={-3} y={0} radius={1.5} fill={color} />
        <Circle x={8} y={0} radius={3.5} {...stroke} />
      </>
    );
  }
  if (kind === "odf") {
    // Tiroir : étagères et connecteurs en façade.
    return (
      <>
        <Rect x={-17} y={-13} width={34} height={26} cornerRadius={2} {...stroke} />
        {[-5, 4].map((y) => (
          <Line key={y} points={[-17, y, 17, y]} {...stroke} />
        ))}
        {[-11, -5, 1, 7, 13].map((x) => (
          <Rect key={x} x={x - 1.5} y={-11} width={3} height={4} fill={color} />
        ))}
      </>
    );
  }
  if (kind === "dslam") {
    // DSLAM : châssis et rangées de lignes.
    return (
      <>
        <Rect x={-17} y={-13} width={34} height={26} cornerRadius={2} {...stroke} />
        {[-6, 2].map((y) => (
          <Line key={y} points={[-12, y, 12, y]} {...stroke} />
        ))}
        <Circle x={11} y={9} radius={1.8} fill={color} />
      </>
    );
  }
  if (kind === "modem") {
    // Modem : boîtier bas et onde de la ligne.
    return (
      <>
        <Rect x={-16} y={-4} width={32} height={14} cornerRadius={3} {...stroke} />
        <Line points={[-10, -9, -5, -13, 0, -9, 5, -13, 10, -9]} {...stroke} />
        <Circle x={-9} y={3} radius={1.6} fill={color} />
        <Circle x={-3} y={3} radius={1.6} fill={color} />
      </>
    );
  }
  if (kind === "analog-phone") {
    // Poste à clavier : combiné posé sur un socle, touches.
    return (
      <>
        <Line points={[-15, -8, -12, -13, 12, -13, 15, -8]} tension={0.3} {...stroke} />
        <Rect x={-12} y={-6} width={24} height={18} cornerRadius={3} {...stroke} />
        {[-6, 0, 6].flatMap((x) => [-1, 5].map((y) => <Circle key={`${String(x)}:${String(y)}`} x={x} y={y} radius={1.4} fill={color} />))}
      </>
    );
  }
  if (kind === "dsl-filter") {
    // Filtre : une entrée, deux sorties, la voie téléphone passe par une bobine.
    return (
      <>
        <Line points={[-16, 0, -6, 0]} {...stroke} />
        <Rect x={-6} y={-9} width={10} height={18} cornerRadius={2} {...stroke} />
        <Line points={[4, -5, 16, -10]} {...stroke} />
        <Line points={[4, 5, 8, 5, 9, 2, 11, 8, 13, 2, 15, 5, 16, 5]} {...stroke} />
      </>
    );
  }
  if (kind === "ip-phone") {
    // Téléphone IP : combiné et écran.
    return (
      <>
        <Line points={[-15, -8, -12, -13, 12, -13, 15, -8]} tension={0.3} {...stroke} />
        <Rect x={-12} y={-6} width={24} height={18} cornerRadius={3} {...stroke} />
        <Rect x={-8} y={-3} width={16} height={6} cornerRadius={1} {...stroke} />
        {[-6, 0, 6].map((x) => (
          <Circle key={x} x={x} y={8} radius={1.4} fill={color} />
        ))}
      </>
    );
  }
  if (kind === "ipbx") {
    // IPBX : serveur en baie, voyant, petit combiné en façade.
    return (
      <>
        <Rect x={-17} y={-12} width={34} height={24} cornerRadius={2} {...stroke} />
        <Line points={[-12, -3, 2, -3]} {...stroke} />
        <Line points={[-12, 4, 2, 4]} {...stroke} />
        <Line points={[7, -5, 9, -7, 13, -7, 15, -5]} tension={0.3} {...stroke} />
        <Rect x={8} y={-3} width={6} height={8} cornerRadius={1} {...stroke} />
      </>
    );
  }
  if (kind === "exchange") {
    // Central : bâtiment, rangées de lignes.
    return (
      <>
        <Line points={[-16, 13, -16, -6, 0, -14, 16, -6, 16, 13, -16, 13]} {...stroke} />
        {[-2, 5].map((y) => (
          <Line key={y} points={[-10, y, 10, y]} {...stroke} />
        ))}
      </>
    );
  }
  if (kind === "patch-panel") {
    // Panneau de brassage : bandeau 1U et rangée de prises RJ45.
    return (
      <>
        <Rect x={-18} y={-8} width={36} height={16} cornerRadius={2} {...stroke} />
        {[-12, -6, 0, 6, 12].map((x) => (
          <Rect key={x} x={x - 2} y={-3} width={4} height={6} cornerRadius={1} fill={color} />
        ))}
      </>
    );
  }
  if (kind === "outlet") {
    // Prise murale : plaque carrée et deux prises RJ45.
    return (
      <>
        <Rect x={-13} y={-13} width={26} height={26} cornerRadius={4} {...stroke} />
        {[-6, 6].map((x) => (
          <Rect key={x} x={x - 3.5} y={-4} width={7} height={8} cornerRadius={1} {...stroke} />
        ))}
      </>
    );
  }
  if (kind === "splitter") {
    // Une entrée, quatre sorties en éventail.
    return (
      <>
        <Line points={[-16, 0, -4, 0]} {...stroke} />
        {[-12, -4, 4, 12].map((y) => (
          <Line key={y} points={[-4, 0, 16, y]} {...stroke} />
        ))}
        <Circle x={-4} y={0} radius={3} fill={color} />
      </>
    );
  }
  if (kind === "pbo") {
    // Boîte de rue : couvercle et départs vers les abonnés.
    return (
      <>
        <Rect x={-14} y={-12} width={28} height={18} cornerRadius={3} {...stroke} />
        <Line points={[-14, -6, 14, -6]} {...stroke} />
        {[-8, 0, 8].map((x) => (
          <Line key={x} points={[x, 6, x, 13]} {...stroke} />
        ))}
      </>
    );
  }
  if (kind === "pto") {
    // Prise murale : plaque et logement du connecteur.
    return (
      <>
        <Rect x={-13} y={-13} width={26} height={26} cornerRadius={4} {...stroke} />
        <Rect x={-5} y={-7} width={10} height={14} cornerRadius={2} {...stroke} />
        <Line points={[0, -3, 0, 3]} {...stroke} />
      </>
    );
  }
  if (kind === "splice-box") {
    // Manchon d'épissure : corps allongé, câbles aux extrémités.
    return (
      <>
        <Rect x={-12} y={-8} width={24} height={16} cornerRadius={8} {...stroke} />
        <Line points={[-18, 0, -12, 0]} {...stroke} />
        <Line points={[12, 0, 18, 0]} {...stroke} />
        <Line points={[-5, -3, 5, 3]} {...stroke} />
        <Line points={[-5, 3, 5, -3]} {...stroke} />
      </>
    );
  }
  if (kind === "firewall") {
    // Pare-feu : mur de briques.
    return (
      <>
        <Rect x={-16} y={-12} width={32} height={24} cornerRadius={2} {...stroke} />
        <Line points={[-16, -4, 16, -4]} {...stroke} />
        <Line points={[-16, 4, 16, 4]} {...stroke} />
        <Line points={[-4, -12, -4, -4]} {...stroke} />
        <Line points={[8, -12, 8, -4]} {...stroke} />
        <Line points={[-10, -4, -10, 4]} {...stroke} />
        <Line points={[2, -4, 2, 4]} {...stroke} />
        <Line points={[-4, 4, -4, 12]} {...stroke} />
        <Line points={[8, 4, 8, 12]} {...stroke} />
      </>
    );
  }
  // Routeur : cercle et quatre flèches (acheminement dans toutes les directions).
  return (
    <>
      <Circle radius={15} {...stroke} />
      <Line points={[-8, 0, 8, 0]} {...stroke} />
      <Line points={[0, -8, 0, 8]} {...stroke} />
      <Line points={[5, -3, 8, 0, 5, 3]} {...stroke} />
      <Line points={[-5, -3, -8, 0, -5, 3]} {...stroke} />
      <Line points={[-3, -5, 0, -8, 3, -5]} {...stroke} />
      <Line points={[-3, 5, 0, 8, 3, 5]} {...stroke} />
    </>
  );
}

interface DeviceNodeProps {
  id: string;
  kind: DeviceKind;
  name: string;
  detail: string | null;
  x: number;
  y: number;
  selected: boolean;
  linkSource: boolean;
  draggable: boolean;
  colors: ThemeColors;
  onSelect: (id: string) => void;
  onDragMove: (id: string, x: number, y: number) => void;
  onDragEnd: (id: string, x: number, y: number) => void;
}

export function DeviceNode(props: DeviceNodeProps) {
  const { id, kind, name, detail, x, y, selected, linkSource, draggable, colors } = props;
  const outline = selected || linkSource ? colors.accent : colors["border-strong"];
  const position = (event: KonvaEventObject<DragEvent>) => [event.target.x(), event.target.y()] as const;
  return (
    <Group
      x={x}
      y={y}
      draggable={draggable}
      onClick={() => {
        props.onSelect(id);
      }}
      onTap={() => {
        props.onSelect(id);
      }}
      onDragStart={() => {
        props.onSelect(id);
      }}
      onDragMove={(event) => {
        props.onDragMove(id, ...position(event));
      }}
      onDragEnd={(event) => {
        props.onDragEnd(id, ...position(event));
      }}
      onMouseEnter={(event) => {
        const container = event.target.getStage()?.container();
        if (container) container.style.cursor = draggable ? "grab" : "pointer";
      }}
      onMouseLeave={(event) => {
        const container = event.target.getStage()?.container();
        if (container) container.style.cursor = "";
      }}
    >
      <Rect
        x={-HALF}
        y={-HALF}
        width={DEVICE_SIZE}
        height={DEVICE_SIZE}
        cornerRadius={10}
        fill={colors.surface}
        stroke={outline}
        strokeWidth={selected || linkSource ? 2.5 : 1.5}
        dash={linkSource ? [6, 4] : []}
      />
      <Glyph kind={kind} color={colors.text} />
      <Text text={name} y={HALF + 6} width={140} x={-70} align="center" fontSize={13} fontStyle="600" fill={colors.text} />
      {detail && (
        <Text text={detail} y={HALF + 23} width={160} x={-80} align="center" fontSize={11} fontFamily="ui-monospace, Consolas, monospace" fill={colors["text-muted"]} />
      )}
    </Group>
  );
}
