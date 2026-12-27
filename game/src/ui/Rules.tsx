/** The rule cards to look at again: those of a level from its screen, all that were met from the settings. */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { metRules, SCENES, sceneGame, type LessonId } from '../data/lessons';
import { pressed as answer } from '../feel';
import { useStrings } from '../i18n';
import { getData } from '../store';
import { Btn, Drawer, Sheet, Slab } from './controls';
import { Icon } from './Icon';
import { LessonCard } from './Lesson';
import { MiniBoard } from './MiniBoard';
import { Presence } from './motion';
import { Txt } from './text';
import { useTheme } from './theme';

export function Rules({ open, level, drawer, onClose }: { open: boolean; level?: number; /** The settings open cards from below, the play screens windows. */ drawer?: boolean; onClose: () => void }) {
  const s = useStrings();
  const [card, setCard] = useState<LessonId | null>(null);
  return (
    <>
      <Presence>
        {/* One child, not two: a list is never empty, and the window would vanish instead of leaving. */}
        {open &&
          !card &&
          (drawer ? (
            <Drawer onClose={onClose}>
              <Txt kind="title">{s.howTo}</Txt>
              <Tiles level={level} pick={setCard} />
              <Txt>{s.howMore}</Txt>
              <Btn label={s.close} quiet onPress={onClose} />
            </Drawer>
          ) : (
            <Sheet title={s.rules} onClose={onClose}>
              <Tiles level={level} pick={setCard} />
            </Sheet>
          ))}
      </Presence>
      <Presence>{open && card && <LessonCard key={card} id={card} again onClose={() => setCard(null)} />}</Presence>
    </>
  );
}

function Tiles({ level, pick }: { level?: number; pick: (id: LessonId) => void }) {
  const s = useStrings();
  const t = useTheme();
  const [ids] = useState(() => metRules(getData(), level));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
      {ids.map((id) => {
        const [title] = s.lessons[id];
        const g = id === 'lives' ? null : sceneGame(SCENES[id]);
        const u = g ? Math.min(20, 84 / g.w, 46 / g.h) : 0;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={() => {
              answer();
              pick(id);
            }}
            style={({ pressed }) => ({ width: '47%', opacity: pressed ? 0.6 : 1 })}
          >
            <Slab face={t.surface} edge={t.under} r={16} deep={2} style={{ height: 104, paddingHorizontal: 8, paddingVertical: 10, alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ height: 46, justifyContent: 'center' }}>{g ? <MiniBoard g={g} u={u} well={t.well} ink={t.card[3]!} stone={t.stone} /> : <Icon name="heart" size={38} />}</View>
              <Txt kind="button" center numberOfLines={2} maxFontSizeMultiplier={1.1} style={{ fontSize: 13.5, lineHeight: 17 }}>
                {title}
              </Txt>
            </Slab>
          </Pressable>
        );
      })}
    </View>
  );
}
