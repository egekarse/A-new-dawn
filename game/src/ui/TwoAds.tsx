/** Says once, before the first ad, that a life takes two. The heart is made of two halves, and each ad fills one. */
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { useStrings } from '../i18n';
import { useWallet } from '../shop/wallet';
import { Btn, Sheet } from './controls';
import { PLAY } from './Icon';
import { Txt } from './text';
import { edgeOf, mix, useTheme } from './theme';

const HEART = 'M32 15.4Q38 7 46.5 7C56.5 7 62 13.5 62 22.7C62 29.7 58.2 34.2 53.8 38.6L36.6 55.3Q32 59.6 27.4 55.3L10.2 38.6C5.8 34.2 2 29.7 2 22.7C2 13.5 7.5 7 17.5 7Q26 7 32 15.4Z';

function Half({ left, full }: { left?: boolean; full: boolean }) {
  const t = useTheme();
  const empty = t.well;
  return (
    <G transform={`translate(${left ? -1.6 : 1.6} 0)`}>
      <G clipPath={left ? 'url(#left)' : 'url(#right)'}>
        <Path d={HEART} transform="translate(0 3.4)" fill={full ? '#D32E41' : edgeOf(empty)} />
        <Path d={HEART} fill={full ? '#FF544F' : empty} />
        {full && left && <Path d="M9.3 19Q10.4 14.1 16.9 13" stroke="#FFFFFF" strokeOpacity={0.64} strokeWidth={3.1} strokeLinecap="round" fill="none" />}
      </G>
      {!full && <Path d={PLAY} transform={`translate(${left ? 10.5 : 40} 20) scale(0.22)`} fill={mix(empty, t.ink, 0.42)} />}
    </G>
  );
}

export function TwoAds({ start, close }: { start: () => void; close: () => void }) {
  const s = useStrings();
  const { w } = useWallet();
  const half = w.lifeAds > 0;
  return (
    <Sheet middle onClose={close}>
      <View style={{ alignItems: 'center', marginTop: 4 }}>
        <Svg width={148} height={124} viewBox="-3 4 70 58.6">
          <Defs>
            <ClipPath id="left">
              <Rect x={-5} y={0} width={37} height={70} />
            </ClipPath>
            <ClipPath id="right">
              <Rect x={32} y={0} width={40} height={70} />
            </ClipPath>
          </Defs>
          <Half left full={half} />
          <Half full={false} />
        </Svg>
      </View>
      <View style={{ gap: 2 }}>
        <Txt kind="title" center>
          {half ? s.halfDone : s.twoAds}
        </Txt>
        <Txt center>{half ? s.halfNote : s.twoAdsNote}</Txt>
      </View>
      <Btn
        label={s.startAds}
        icon="play"
        onPress={() => {
          close();
          start();
        }}
      />
      <Btn label={s.notNow} quiet onPress={close} />
    </Sheet>
  );
}
