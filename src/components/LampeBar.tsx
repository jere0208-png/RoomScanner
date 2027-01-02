/**
 * LA LAMPE QU'ON TOUCHE, chez un particulier : son nom de magasin, et trois
 * gestes — un autre modèle, au centre, retirée. Elle se déplace du doigt.
 *
 * Ni « Relier », ni circuit, ni cote : l'électricien a sa barre (`CeilingBar`).
 */
import React from 'react';
import { roomParts } from '../geometry/floorplan';
import { pieceDuCote } from '../geometry/electrical';
import { nomDeLApplique, nomDeLaLampe } from '../geometry/lampes';
import { useScanStore } from '../store/scanStore';
import { haptic } from '../ui/haptic';
import { SOLAIRES } from '../ui/solaires';
import { StripBar } from './StripBar';

export function LampeBar({ id, ligne, styles, onModele, onFermer }: {
  /** La lampe touchée, au plafond ou au mur ; `null` quand on tient une ligne. */
  id: string | null;
  /** La ligne entière. */
  ligne: string | null;
  styles: React.ComponentProps<typeof StripBar>['styles'];
  onModele: (cible: { id: string; ligne: boolean }) => void;
  onFermer: () => void;
}) {
  const walls = useScanStore((s) => s.walls);
  const rooms = useScanStore((s) => s.rooms);
  const objects = useScanStore((s) => s.objects);
  const ceiling = useScanStore((s) => s.ceiling);
  const fixtures = useScanStore((s) => s.fixtures);
  const lampes = ligne ? ceiling.filter((x) => x.row === ligne) : ceiling.filter((x) => x.id === id);
  const applique = lampes.length === 0 ? fixtures.find((x) => x.id === id && x.kind === 'applique') : undefined;
  const cl = lampes[0];
  if (!cl && !applique) return null;
  const mur = applique && walls.find((w) => w.id === applique.wallId);
  const roomId = cl ? cl.roomId : mur ? pieceDuCote(mur, applique!.side, walls, rooms) : null;
  const part = roomParts(walls, rooms).find((p) => p.roomId === roomId);
  const nom = cl ? nomDeLaLampe(cl, rooms, part?.walls, objects) : nomDeLApplique(applique!);
  const piece = rooms.find((r) => r.id === roomId)?.name;
  const centrer = () => {
    const st = useScanStore.getState();
    if (applique && mur) {
      // Au milieu du mur entier, d'un angle de la pièce à l'autre.
      st.surLeMur(mur.id, roomId, (la) => {
        const ici = la.walls.find((w) => w.id === mur.id)!;
        la.moveFixture(applique.id, Math.hypot(ici.b.x - ici.a.x, ici.b.z - ici.a.z) / 2, applique.height);
      });
      // Un autre appareil tient le milieu : juste à côté.
      st.surLeMur(mur.id, roomId, (la) => la.rangerLAppareil(applique.id));
    } else if (cl && part) {
      const n = lampes.length;
      const milieu = { x: lampes.reduce((t, x) => t + x.at.x, 0) / n, z: lampes.reduce((t, x) => t + x.at.z, 0) / n };
      if (ligne) st.moveCeilingRow(ligne, part.labelAt.x - milieu.x, part.labelAt.z - milieu.z);
      else st.moveCeiling(cl.id, part.labelAt);
    }
    haptic('succes');
  };
  // Un ruban suit les murs : le centrer l'enverrait dans la pièce d'à côté.
  const seCentre = !cl?.trace;
  return (
    <StripBar
      styles={styles}
      onFermer={onFermer}
      icone={SOLAIRES.lumiere}
      strong={lampes.length > 1 ? `${lampes.length} × ${nom}` : nom}
      note={[piece, cl?.trace ? null : lampes.length > 1 ? 'Glissez-les pour les déplacer' : 'Glissez-la pour la déplacer'].filter(Boolean).join(' · ')}
      actions={[
        { label: 'Modèle', icone: SOLAIRES.lumiere, sansMot: true, onPress: () => onModele({ id: (cl ?? applique!).id, ligne: !!ligne }) },
        ...(seCentre ? [{ label: 'Centrer', icone: SOLAIRES.centrer, sansMot: true, onPress: centrer }] : []),
        {
          label: 'Retirer', icone: SOLAIRES.supprimer, danger: true, sansMot: true,
          onPress: () => {
            const st = useScanStore.getState();
            st.retirerLampes((cl ? lampes : [applique!]).map((x) => x.id));
            haptic('succes');
            onFermer();
          },
        },
      ]}
    />
  );
}
