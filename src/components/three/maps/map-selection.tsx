import { Html } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { createContext, useContext, useState, type ReactNode, type RefObject } from 'react';
import type { Object3D } from 'three';
import { useLanguage } from '@/i18n/language';
import type { CatalogText } from '@/i18n/messages';
import styles from '../../explore.module.scss';

export type MapTarget = { name: CatalogText; select: () => void; key: string };
type Point = { x: number; y: number };
type Choices = { targets: MapTarget[]; point: Point };
const Selection = createContext<((choices: Choices | null) => void) | null>(null);

export function MapSelection({ children }: { children: ReactNode }) {
  const { t, catalogText } = useLanguage();
  const [choices, setChoices] = useState<Choices | null>(null);

  return (
    <Selection.Provider value={setChoices}>
      {children}
      {choices && (
        <Html fullscreen style={{ pointerEvents: 'none' }}>
          <section
            className={styles.mapChoices}
            role="dialog"
            aria-label={t('map.chooseTarget')}
            style={{ left: `clamp(8px, ${choices.point.x}px, calc(100% - min(260px, 100% - 16px) - 8px))`, top: `clamp(8px, ${choices.point.y}px, 56%)` }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setChoices(null);
            }}
          >
            <button type="button" onClick={() => setChoices(null)}>
              {t('map.closeTargets')}
            </button>
            {choices.targets.map(({ key, name, select }, index) => (
              <button
                type="button"
                key={key}
                autoFocus={index === 0}
                onClick={() => {
                  setChoices(null);
                  select();
                }}
              >
                {catalogText(name)}
              </button>
            ))}
          </section>
        </Html>
      )}
    </Selection.Provider>
  );
}

export function useMapTarget(mesh: RefObject<Object3D | null>, target?: MapTarget) {
  const selection = useContext(Selection);
  const [highlighted, setHighlighted] = useState(false);
  if (!target) return { highlighted: false, bindings: {} };

  return {
    highlighted,
    bindings: {
      userData: { mapTarget: target },
      onPointerOver: (event: ThreeEvent<PointerEvent>) => {
        if (!mesh.current?.visible || event.pointerType === 'touch') return;
        event.stopPropagation();
        setHighlighted(true);
      },
      onPointerOut: () => setHighlighted(false),
      onClick: (event: ThreeEvent<MouseEvent>) => {
        if (!mesh.current?.visible || event.delta > 4) return;
        event.stopPropagation();
        const matches = new Map<string, MapTarget>();
        for (const { object } of event.intersections) {
          const hit = object.userData.mapTarget as MapTarget | undefined;
          if (object.visible && hit) matches.set(hit.key, hit);
        }
        if (selection && matches.size > 1) {
          const bounds = (event.nativeEvent.target as Element).getBoundingClientRect();
          selection({ targets: [...matches.values()], point: { x: event.clientX - bounds.left, y: event.clientY - bounds.top } });
        } else {
          selection?.(null);
          target.select();
        }
      },
    },
  };
}
