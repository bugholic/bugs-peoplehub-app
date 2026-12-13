import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text, TouchableRipple } from 'react-native-paper';

import { Avatar } from '@/components/avatar';
import { Card, Divider, EmptyState, ErrorState, Loader, Row, Screen, StackHeader } from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import type { OrgChart, OrgNode } from '@/lib/types';
import { useAppColors, spacing } from '@/theme';

export default function OrgChartScreen() {
  const { employeeId } = useMe();
  const colors = useAppColors();
  const api = useApi();
  const chart = useAsync((signal) => api<OrgChart>('/api/org-chart', { signal }), [api, employeeId]);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const { roots, childrenOf } = useMemo(() => {
    const nodes = chart.data?.nodes ?? [];
    const ids = new Set(nodes.map((node) => node.id));
    const map = new Map<string, OrgNode[]>();
    const rootNodes: OrgNode[] = [];

    for (const node of nodes) {
      if (!node.managerId || !ids.has(node.managerId)) {
        rootNodes.push(node);
        continue;
      }
      const siblings = map.get(node.managerId) ?? [];
      siblings.push(node);
      map.set(node.managerId, siblings);
    }

    const sort = (list: OrgNode[]) => [...list].sort((a, b) => a.name.localeCompare(b.name));
    for (const [key, list] of map) map.set(key, sort(list));

    return { roots: sort(rootNodes), childrenOf: map };
  }, [chart.data]);

  function toggle(id: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Screen scroll bottomInset={spacing.xxxl}>
      <StackHeader title="Org chart" />
      {chart.data?.scope === 'team' ? (
        <Text variant="bodySmall" style={{ color: colors.ink3, marginBottom: spacing.md }}>
          Your reporting manager and the people who report directly to you.
        </Text>
      ) : null}

      {chart.loading && !chart.data ? <Loader label="Drawing the chart…" /> : null}
      {chart.error ? <ErrorState error={chart.error} onRetry={chart.reload} /> : null}

      {chart.data && roots.length === 0 ? (
        <EmptyState icon="sitemap-outline" title="No reporting lines yet" message="Assign reporting managers to build the chart." />
      ) : null}

      {roots.length ? (
        <Card padded={false}>
          {roots.map((node, index) => (
            <View key={node.id}>
              {index > 0 ? <Divider /> : null}
              <TreeNode node={node} depth={0} childrenOf={childrenOf} collapsed={collapsed} toggle={toggle} />
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function TreeNode({
  node,
  depth,
  childrenOf,
  collapsed,
  toggle,
}: {
  node: OrgNode;
  depth: number;
  childrenOf: Map<string, OrgNode[]>;
  collapsed: Set<string>;
  toggle: (id: string) => void;
}) {
  const colors = useAppColors();
  const children = childrenOf.get(node.id) ?? [];
  const isOpen = !collapsed.has(node.id);

  return (
    <View>
      <TouchableRipple onPress={() => router.push(`/employee/${node.id}`)} borderless>
        <Row gap={spacing.sm} style={[styles.row, { paddingLeft: spacing.sm + depth * 18 }]}>
          {children.length ? (
            <IconButton
              icon={isOpen ? 'chevron-down' : 'chevron-right'}
              size={18}
              onPress={() => toggle(node.id)}
              style={{ margin: 0 }}
            />
          ) : (
            <View style={styles.spacer} />
          )}
          <Avatar name={node.name} photoUrl={node.photoUrl} size={36} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyMedium" style={{ color: colors.ink }} numberOfLines={1}>
              {node.name}
            </Text>
            <Text variant="labelSmall" style={{ color: colors.ink3 }} numberOfLines={1}>
              {node.title ?? 'No designation'}
            </Text>
          </View>
          <Text variant="labelSmall" style={{ color: colors.ink3 }}>
            {children.length ? `${children.length} report${children.length === 1 ? '' : 's'}` : ''}
          </Text>
        </Row>
      </TouchableRipple>
      {isOpen
        ? children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              childrenOf={childrenOf}
              collapsed={collapsed}
              toggle={toggle}
            />
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingRight: spacing.lg, paddingVertical: spacing.sm, alignItems: 'center' },
  spacer: { width: 34 },
});
