import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Row } from './components';
import { Display } from './Text';
import { colors, radius } from './theme';

/** Panel that slides up over the current screen. Back button and a tap outside close it. */
export function Sheet({ visible, title, onClose, children, footer }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(35,39,47,0.45)' }} />
        <View style={{ maxHeight: '88%', backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: 'hidden' }}>
          <Row style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
            <Display size={26} style={{ flex: 1 }}>
              {title}
            </Display>
            <IconButton icon="close" size={26} color={colors.text} accessibilityLabel="Close" onPress={onClose} />
          </Row>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12, paddingBottom: footer ? 16 : insets.bottom + 24 }}>{children}</ScrollView>
          {footer ? <View style={{ padding: 16, paddingBottom: insets.bottom + 16, backgroundColor: colors.bg }}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}
