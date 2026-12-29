import { Fragment } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DimensionValue, StyleProp, ViewStyle } from "react-native";
import Text from "@/components/text";
import { TableHeadRow, tableStyles } from "@/components/ui";
import { colors, shadow, spacing } from "@/lib/theme";

function Bone({
  width = "100%",
  height = 10,
  radius = 5,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: colors.softHover,
        },
        style,
      ]}
    />
  );
}

function ProjectCardSkeleton() {
  return (
    <View style={styles.projectCard}>
      <View style={styles.projectDateCol}>
        <Bone width={26} height={24} radius={6} />
        <Bone width={28} height={8} />
      </View>
      <View style={styles.projectDivider} />
      <View style={styles.projectBody}>
        <View style={styles.rowBetween}>
          <Bone width="52%" height={10} />
          <Bone width={58} height={18} radius={999} />
        </View>
        <Bone width="88%" height={12} />
        <View style={styles.chipsRow}>
          <Bone width={54} height={18} radius={8} />
          <Bone width={72} height={18} radius={8} />
        </View>
      </View>
    </View>
  );
}

export function ProjectsListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.listGap}>
      {Array.from({ length: count }).map((_, index) => (
        <ProjectCardSkeleton key={index} />
      ))}
    </View>
  );
}

export function HomeSkeleton() {
  return (
    <View style={styles.listGap}>
      <View style={styles.statRow}>
        {Array.from({ length: 4 }).map((_, index) => (
          <View key={index} style={styles.statPill}>
            <Bone width={26} height={16} radius={6} />
            <Bone width={52} height={9} />
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Bone width={128} height={12} />
          <Bone width={18} height={18} radius={6} />
        </View>
        <View style={styles.summaryBody}>
          <View style={styles.summaryHero}>
            <Bone width={64} height={32} radius={8} />
            <Bone width={58} height={9} />
          </View>
          <View style={styles.legendGrid}>
            {Array.from({ length: 4 }).map((_, index) => (
              <View key={index} style={styles.legendItem}>
                <View style={styles.legendDot} />
                <Bone width="72%" height={8} />
              </View>
            ))}
          </View>
        </View>
        <Bone height={14} radius={999} />
      </View>

      <View style={styles.tasksSection}>
        <View style={styles.rowBetween}>
          <Bone width={104} height={12} />
          <Bone width={42} height={10} />
        </View>
        <ProjectCardSkeleton />
        <ProjectCardSkeleton />
      </View>
    </View>
  );
}

export function GearRowsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.sheetCard}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.gearRow}>
          <View style={styles.gearIcon} />
          <View style={styles.gearInfo}>
            <Bone width="72%" height={12} />
            <Bone width="48%" height={8} />
          </View>
          <Bone width={58} height={18} radius={999} />
        </View>
      ))}
    </View>
  );
}

export function ProjectDetailSkeleton({ onBack }: { onBack: () => void }) {
  return (
    <>
      <View style={styles.detailHeader}>
        <View style={styles.detailTopRow}>
          <Pressable
            onPress={onBack}
            style={styles.backButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
          <Bone width={118} height={10} />
        </View>
        <Bone width="74%" height={28} radius={8} />
        <Bone width={70} height={20} radius={999} />
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.flexGap}>
            <Bone width={44} height={8} />
            <Bone width={130} height={12} />
          </View>
          <Bone width={38} height={20} radius={999} />
        </View>
        <View style={styles.scheduleBlock}>
          <Bone width={72} height={9} />
          <View style={styles.twoBars}>
            <Bone height={38} radius={14} style={styles.flex1} />
            <Bone height={38} radius={14} style={styles.flex1} />
          </View>
        </View>
        <View style={styles.scheduleBlock}>
          <Bone width={48} height={9} />
          <View style={styles.twoBars}>
            <Bone height={38} radius={14} style={styles.flex1} />
            <Bone height={38} radius={14} style={styles.flex1} />
          </View>
        </View>
        <View style={styles.flexGap}>
          <Bone width={62} height={9} />
          <Bone width="78%" height={12} />
        </View>
      </View>

      <View style={styles.actionRow}>
        <Bone height={44} radius={999} style={styles.flex1} />
        <Bone height={44} radius={999} style={styles.flex1} />
      </View>

      <View style={styles.rowBetween}>
        <Bone width={80} height={13} />
        <Bone width={68} height={9} />
      </View>
      <GearRowsSkeleton />
    </>
  );
}

export function AssetsTableSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View style={styles.assetTableCard}>
      <TableHeadRow style={styles.assetTableHeader}>
        <Text style={[tableStyles.th, styles.assetSkeletonCol]}>Asset</Text>
        <View style={styles.assetSkeletonQty}>
          <Text style={[tableStyles.th, styles.assetSkeletonQtyText]}>Qty</Text>
        </View>
      </TableHeadRow>
      <View style={styles.assetSkeletonDivider} />
      {Array.from({ length: count }).map((_, index) => (
        <Fragment key={index}>
          {index > 0 ? <View style={styles.assetSkeletonDivider} /> : null}
          <View style={styles.assetTableRow}>
            <View style={styles.assetSkeletonCol}>
              <Bone width="72%" height={14} />
              <Bone width="42%" height={9} style={{ marginTop: 7 }} />
            </View>
            <View style={styles.assetSkeletonQty}>
              <Bone width={46} height={30} radius={999} />
            </View>
          </View>
        </Fragment>
      ))}
    </View>
  );
}

export function AssetDetailSkeleton({ onBack }: { onBack: () => void }) {
  return (
    <>
      <View style={styles.detailHeader}>
        <View style={styles.detailTopRow}>
          <Pressable
            onPress={onBack}
            style={styles.backButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
          <Bone width={96} height={10} />
        </View>
        <Bone width="68%" height={28} radius={8} />
        <Bone width={64} height={20} radius={999} />
      </View>

      <View style={styles.identityCard}>
        <View style={styles.qrSkeleton}>
          <Bone width={106} height={106} radius={10} />
        </View>
        <View style={styles.identityLines}>
          <Bone width={50} height={8} />
          <Bone width="82%" height={16} />
          <Bone width="64%" height={10} />
          <View style={styles.chipsRow}>
            <Bone width={46} height={18} radius={999} />
            <Bone width={64} height={18} radius={999} />
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Bone width={64} height={14} />
        {Array.from({ length: 5 }).map((_, index) => (
          <View key={index} style={styles.infoRowSkeleton}>
            <Bone width={72} height={8} />
            <Bone width="58%" height={11} />
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Bone width={58} height={14} />
        <View style={styles.photoRow}>
          <Bone height={136} radius={16} style={styles.flex1} />
          <Bone height={136} radius={16} style={styles.flex1} />
        </View>
      </View>

      <View style={styles.card}>
        <Bone width={94} height={14} />
        {Array.from({ length: 2 }).map((_, index) => (
          <View key={index} style={styles.rowGap}>
            <Bone width="56%" height={11} />
            <Bone width="40%" height={8} />
          </View>
        ))}
      </View>
    </>
  );
}

export function KitsTableSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View style={styles.tableCard}>
      <TableHeadRow style={styles.tableRowPad}>
        <Text style={[tableStyles.th, styles.kitCol]}>Kit</Text>
        <Text style={[tableStyles.th, styles.pillHeaderCol]}>Assets</Text>
      </TableHeadRow>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.tableRow}>
          <View style={styles.kitCol}>
            <Bone width="62%" height={12} />
            <Bone width="40%" height={8} style={{ marginTop: 5 }} />
            <Bone width="74%" height={8} style={{ marginTop: 5 }} />
          </View>
          <View style={styles.pillCellCol}>
            <Bone width={30} height={20} radius={999} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function CasesTableSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View style={styles.tableCard}>
      <TableHeadRow style={styles.tableRowPad}>
        <Text style={[tableStyles.th, styles.kitCol]}>Case</Text>
        <Text style={[tableStyles.th, styles.pillHeaderCol]}>Units</Text>
      </TableHeadRow>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.tableRow}>
          <View style={styles.kitCol}>
            <Bone width="46%" height={10} />
            <Bone width="64%" height={9} style={{ marginTop: 5 }} />
          </View>
          <View style={styles.pillCellCol}>
            <Bone width={30} height={20} radius={999} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function UnitsModelsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View style={styles.tableCard}>
      <TableHeadRow style={styles.tableRowPad}>
        <Text style={[tableStyles.th, styles.flex1]}>Model</Text>
        <Text style={[tableStyles.th, styles.unitsPillCol]}>Units</Text>
      </TableHeadRow>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.tableRow}>
          <View style={styles.flex1}>
            <Bone width="64%" height={12} />
          </View>
          <View style={styles.unitsPillCol}>
            <Bone width={30} height={20} radius={999} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function UnitsListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View style={styles.tableCard}>
      <TableHeadRow style={styles.tableRowPad}>
        <Text style={[tableStyles.th, styles.unitCodeCol]}>Code</Text>
        <Text style={[tableStyles.th, styles.flex1]}>Model</Text>
        <Text style={[tableStyles.th, styles.flex1]}>Location</Text>
      </TableHeadRow>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.tableRow}>
          <View style={styles.unitCodeCol}>
            <Bone width={72} height={10} />
          </View>
          <View style={[styles.flex1, styles.padRight]}>
            <Bone width="82%" height={10} />
            <Bone width="56%" height={10} style={{ marginTop: 5 }} />
          </View>
          <View style={styles.flex1}>
            <Bone width="76%" height={10} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function KitDetailSkeleton({ onBack }: { onBack: () => void }) {
  return (
    <>
      <View style={styles.detailHeader}>
        <View style={styles.detailTopRow}>
          <Pressable
            onPress={onBack}
            style={styles.backButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
        </View>
        <Bone width="64%" height={28} radius={8} />
        <Bone width="42%" height={10} />
      </View>
      <View style={styles.tableCard}>
        <TableHeadRow style={styles.tableRowPad}>
          <Text style={[tableStyles.th, styles.kitCol]}>Asset</Text>
          <Text style={[tableStyles.th, styles.statusHeaderCol]}>Status</Text>
        </TableHeadRow>
        {Array.from({ length: 4 }).map((_, index) => (
          <View key={index} style={styles.tableRow}>
            <View style={styles.kitCol}>
              <Bone width="66%" height={12} />
              <Bone width="44%" height={8} style={{ marginTop: 5 }} />
            </View>
            <View style={styles.statusCellCol}>
              <Bone width={58} height={20} radius={999} />
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

export function ScanProjectSkeleton() {
  return (
    <>
      <View style={styles.scanManualCard}>
        <Bone width={148} height={12} />
        <View style={styles.scanInputRow}>
          <Bone height={44} radius={999} style={styles.flex1} />
          <Bone width={56} height={44} radius={999} />
        </View>
      </View>
      <View style={styles.scanContextRow}>
        <Bone width={16} height={16} radius={8} />
        <Bone width="66%" height={10} />
      </View>
      <View style={styles.cameraBlock}>
        <Bone width={64} height={64} radius={18} />
        <Bone width={120} height={10} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  listGap: {
    gap: spacing.lg,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowGap: {
    gap: 4,
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
  flexGap: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  padRight: {
    paddingRight: spacing.sm,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.lg,
    gap: spacing.lg,
    ...shadow,
  },
  projectCard: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.lg,
    ...shadow,
  },
  projectDateCol: {
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  projectDivider: {
    width: 1,
    backgroundColor: colors.line,
    marginVertical: 2,
  },
  projectBody: {
    flex: 1,
    minWidth: 0,
    gap: 7,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  statRow: {
    flexDirection: "row",
    gap: spacing.md,
    overflow: "hidden",
  },
  statPill: {
    minWidth: 140,
    height: 60,
    borderRadius: 999,
    backgroundColor: colors.card,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: spacing.lg,
    ...shadow,
  },
  summaryBody: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.lg,
  },
  summaryHero: {
    minWidth: 92,
    gap: 6,
  },
  legendGrid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 12,
  },
  legendItem: {
    width: "50%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.softHover,
  },
  tasksSection: {
    backgroundColor: colors.panel,
    borderRadius: 24,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    gap: spacing.md,
  },
  sheetCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    overflow: "hidden",
    ...shadow,
  },
  gearRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
  },
  gearIcon: {
    width: 36,
    height: 36,
    borderRadius: 14,
    backgroundColor: colors.softHover,
  },
  gearInfo: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  detailHeader: {
    gap: spacing.sm,
  },
  detailTopRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  backButton: {
    width: 44,
    height: 44,
    marginLeft: -8,
    alignItems: "center",
    justifyContent: "center",
  },
  scheduleBlock: {
    gap: 6,
  },
  twoBars: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  tableCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  tableRowPad: {
    paddingHorizontal: spacing.sm,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  assetCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 48,
  },
  qtyCol: {
    width: 56,
  },
  assetTableCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  assetTableHeader: {
    paddingHorizontal: 18,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  assetTableRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: 18,
    paddingVertical: spacing.lg,
  },
  assetSkeletonDivider: {
    height: 1,
    backgroundColor: colors.line,
    marginHorizontal: 18,
  },
  assetSkeletonCol: {
    flex: 1,
    minWidth: 0,
    paddingLeft: 20,
    paddingRight: spacing.md,
  },
  assetSkeletonQty: {
    width: 66,
    alignItems: "flex-end",
  },
  assetSkeletonQtyText: {
    textAlign: "right",
  },
  kitCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: spacing.sm,
  },
  pillHeaderCol: {
    width: 64,
  },
  pillCellCol: {
    width: 64,
  },
  unitsPillCol: {
    width: 56,
  },
  unitCodeCol: {
    width: 96,
  },
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.lg,
    ...shadow,
  },
  qrSkeleton: {
    padding: spacing.xs,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  identityLines: {
    flex: 1,
    minWidth: 0,
    gap: 7,
  },
  infoRowSkeleton: {
    gap: 5,
    paddingVertical: 4,
  },
  photoRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  statusHeaderCol: {
    width: 100,
  },
  statusCellCol: {
    width: 100,
  },
  scanManualCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow,
  },
  scanInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  scanContextRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  cameraBlock: {
    height: 340,
    borderRadius: 24,
    backgroundColor: colors.softHover,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
});
