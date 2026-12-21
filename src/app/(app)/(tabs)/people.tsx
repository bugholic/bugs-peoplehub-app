import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Searchbar, Text, TouchableRipple } from 'react-native-paper';

import { Avatar } from '@/components/avatar';
import {
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Header,
  Loader,
  MenuRow,
  Row,
  Screen,
  SectionTitle,
} from '@/components/ui';
import { useLocalQuery } from '@/hooks/use-local-query';
import { useMe } from '@/hooks/use-me';
import type { EmployeeList } from '@/lib/types';
import { useAppColors, spacing } from '@/theme';

export default function PeopleScreen() {
  const colors = useAppColors();
  const { employeeId, isAdmin } = useMe();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // The unfiltered directory is cached locally; a search is its own cached request. When a search has never
  // been fetched (offline), filter the cached directory on the phone instead.
  const all = useLocalQuery<EmployeeList>('/api/employees?pageSize=50', { enabled: Boolean(employeeId) });
  const search = useLocalQuery<EmployeeList>(
    debounced ? `/api/employees?pageSize=50&q=${encodeURIComponent(debounced)}` : null,
    { enabled: Boolean(employeeId) && Boolean(debounced) },
  );
  const localMatches = useMemo<EmployeeList | null>(() => {
    if (!debounced || !all.data) return null;
    const needle = debounced.toLowerCase();
    const items = all.data.items.filter((person) =>
      [person.firstName, person.lastName, `${person.firstName} ${person.lastName}`, person.empCode, person.email]
        .some((value) => value?.toLowerCase().includes(needle)),
    );
    return { ...all.data, items, total: items.length };
  }, [debounced, all.data]);

  const active = debounced ? search : all;
  const people = {
    ...active,
    data: debounced ? (search.data ?? (search.loading ? null : localMatches)) : all.data,
    error: debounced && localMatches ? null : active.error,
  };

  return (
    <Screen
      scroll
      refreshing={people.refreshing}
      onRefresh={people.refresh}
      bottomInset={120}
    >
      <Header
        title="People"
        subtitle="The directory for your organization"
        right={
          isAdmin ? (
            <IconButton
              icon="account-plus-outline"
              mode="contained-tonal"
              onPress={() => router.push('/employee/new')}
            />
          ) : undefined
        }
      />

      <Searchbar
        placeholder="Search name, code or email"
        value={query}
        onChangeText={setQuery}
        style={{ backgroundColor: colors.surface, borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth }}
        inputStyle={{ fontSize: 15 }}
        elevation={0}
      />

      <Card onPress={() => router.push('/org-chart')} style={{ marginTop: spacing.md }}>
        <MenuRow icon="sitemap-outline" title="Org chart" subtitle="See who reports to whom" />
      </Card>

      <SectionTitle
        action={
          people.data ? (
            <Text variant="labelSmall" style={{ color: colors.ink3 }}>
              {people.data.total} people
            </Text>
          ) : null
        }
      >
        Directory
      </SectionTitle>

      {people.loading && !people.data ? <Loader label="Loading people…" /> : null}
      {people.error ? <ErrorState error={people.error} onRetry={people.reload} /> : null}
      {people.data?.items.length === 0 ? (
        <EmptyState
          icon="account-search-outline"
          title={debounced ? 'No matches' : 'No employees yet'}
          message={
            debounced
              ? `Nothing matched “${debounced}”. Try a different name or employee code.`
              : 'Add employees from the People screen or invite them from Organization.'
          }
        />
      ) : null}

      {people.data?.items.length ? (
        <Card padded={false}>
          {people.data.items.map((person, index) => (
            <View key={person.id}>
              {index > 0 ? <Divider inset={72} /> : null}
              <TouchableRipple onPress={() => router.push(`/employee/${person.id}`)} borderless>
                <Row gap={spacing.md} style={styles.row}>
                  <Avatar name={`${person.firstName} ${person.lastName}`} photoUrl={person.photoUrl} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyLarge" style={{ color: colors.ink }} numberOfLines={1}>
                      {person.firstName} {person.lastName}
                    </Text>
                    <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 1 }} numberOfLines={1}>
                      {[person.designation?.name, person.department?.name].filter(Boolean).join(' · ') ||
                        person.email}
                    </Text>
                  </View>
                  <Text variant="labelSmall" style={{ color: colors.brandInk }}>
                    {person.empCode}
                  </Text>
                </Row>
              </TouchableRipple>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
});
