import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import { RefreshCw, Search, X } from "lucide-react";
import { usePagination } from "@/hooks/usePagination";
import { useContactsData } from "@/contexts/ContactsDataContext";
import { useAuth } from "@/contexts/AuthContext";
import { decryptName } from "@/services/encryption";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { firestoreGroupsApi } from "@/services/firestoreGroups";
import { useToast } from "@/contexts/ToastContext";
import { firestoreCustomFieldsApi } from "@/services/firestoreCustomFields";
import { firestoreColumnLayoutsApi } from "@/services/firestoreColumnLayouts";
import { firestoreContactLayoutApi } from "@/services/firestoreContactLayout";
import { buildFieldRegistry } from "@/services/groups/fieldRegistry";
import { buildPercentileFn } from "@/services/groups/stats";
import { useGroupFavorites } from "@/hooks/useGroupFavorites";
import { useProgramNames } from "@/hooks/useProgramNames";
import GroupDropdown from "@/components/admin/contacts/groups/GroupDropdown";
import GroupConditionBuilder from "@/components/admin/contacts/groups/GroupConditionBuilder";
import ContactsTable from "@/components/admin/contacts/ContactsTable";
import PaginationFooter from "@/components/admin/contacts/PaginationFooter";
import ColumnEditorModal from "@/components/admin/contacts/columns/ColumnEditorModal";
import SelectionMenu from "@/components/admin/contacts/selection/SelectionMenu";
import ActionsMenu from "@/components/admin/contacts/actions/ActionsMenu";
import ListToolbar from "@/components/admin/contacts/ListToolbar";
import QuickFilters from "@/components/admin/contacts/filters/QuickFilters";
import ContactPanel from "@/components/admin/contacts/ContactPanel";
import PipelineKanbanBoard from "@/components/admin/crm/PipelineKanbanBoard";
import LeadCSVImportModal from "@/components/admin/crm/LeadCSVImportModal";
import { useContactSelection } from "@/hooks/useContactSelection";
import FindBox from "@/components/admin/contacts/FindBox";
import { useRegion } from "@/contexts/RegionContext";
import { contactRecordApi } from "@/services/contactRecordApi";
import { useRecordSwitch } from "@/components/admin/contacts/record/useContactRecord";
import { useContactListView } from "@/components/admin/contacts/useContactListView";
import { setLeadAssignee, setLeadStatus, type Assignee } from "@/services/contacts/leadWork";
import { isFiltering, programChoices, readFilters, writeFilters, type QuickFilterState } from "@/services/contacts/quickFilters";
import type { CellContext } from "@/components/admin/contacts/columns/ColumnCell";
import type { StatusOption } from "@/components/admin/contacts/columns/StatusPicker";
import type { ContactLayout } from "@/types/contactLayout";
import { ALL_GROUP_ID, type CreateGroupData, type Group } from "@/types/group";
import { DEFAULT_COLUMNS, type ColumnDef } from "@/types/columnLayout";
import type { Lead } from "@/types/lead";
import type { CustomFieldDefinition } from "@/types/customField";

const RECORDS_PER_PAGE_OPTIONS = [25, 50, 100, 200];

export default function ContactsListTable() {
  const { leads, loading, isFullyLoaded, error, refresh, patchLead } = useContactsData();
  const location = useLocation();
  const recordSwitch = useRecordSwitch();
  const showFindBox = recordSwitch.loaded && !recordSwitch.findBoxDisabled;
  const { activeRegion } = useRegion();
  // Warm the contact page's server once per list visit, so the first contact opened is fast.
  useEffect(() => {
    if (showFindBox) void contactRecordApi.warm().catch(() => undefined);
  }, [showFindBox, activeRegion]);
  const { user, userProfile } = useAuth();
  const userId = user?.uid;
  const userName = decryptName(userProfile?.name) || user?.email || "Admin";
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const programNames = useProgramNames();

  const view: "list" | "card" = searchParams.get("view") === "card" ? "card" : "list";
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);

  const [groups, setGroups] = useState<Group[]>([]);
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[] | null>(null);
  const [contactLayout, setContactLayout] = useState<ContactLayout | undefined>(undefined);
  const [peekId, setPeekId] = useState<string | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);

  const [columns, setColumns] = useState<ColumnDef[]>(DEFAULT_COLUMNS);
  const [columnEditorOpen, setColumnEditorOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [searchQuery, setSearchQuery] = useState(() => {
    const fromState = (location.state as { q?: unknown } | null)?.q;
    return typeof fromState === "string" ? fromState : searchParams.get("q") ?? "";
  });
  // A bell link opens /admin/crm/contacts?q=…: read it once, then take it out of the address (kept in page state).
  useEffect(() => {
    const q = searchParams.get("q");
    if (q === null) return;
    const next = new URLSearchParams(searchParams);
    next.delete("q");
    setSearchParams(next, { replace: true, state: { q } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { isFavorite, toggle: toggleFavorite } = useGroupFavorites(userId);

  const fields = useMemo(
    () => buildFieldRegistry(customFields ?? [], contactLayout),
    [customFields, contactLayout]
  );

  // Status options for the chips (old values + the team's work values), with their colours.
  const statusOptions = useMemo<StatusOption[] | undefined>(() => {
    if (!customFields) return undefined;
    const def = customFields.find((f) => f.key === "status");
    return (def?.options ?? []).map((o) => ({ value: o, color: def?.optionColors?.[o] }));
  }, [customFields]);

  const loadGroups = useCallback(async () => {
    if (!userId) return;
    setGroups(await firestoreGroupsApi.listForUser(userId));
  }, [userId]);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    firestoreCustomFieldsApi
      .listActive()
      .then(setCustomFields)
      .catch((e: unknown) => {
        console.error("Custom fields failed to load:", e instanceof Error ? e.message : e);
        setCustomFields([]);
      });
    firestoreContactLayoutApi
      .get()
      .then((l) => setContactLayout(l ?? undefined))
      .catch(() => {});
  }, []);

  const activeGroupId = searchParams.get("group") || ALL_GROUP_ID;
  const activeGroup =
    activeGroupId === ALL_GROUP_ID ? null : groups.find((g) => g.id === activeGroupId) ?? null;

  // Per-user, per-group column layout (falls back to the defaults).
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    firestoreColumnLayoutsApi
      .get(userId, activeGroupId)
      .then((layout) => {
        if (cancelled) return;
        setColumns(layout?.columns?.length ? layout.columns : DEFAULT_COLUMNS);
      })
      .catch(() => setColumns(DEFAULT_COLUMNS));
    return () => {
      cancelled = true;
    };
  }, [userId, activeGroupId]);

  const { grouped, searched, keepInPlace, releaseRows, viewKey } = useContactListView({
    leads,
    group: activeGroup,
    groupId: activeGroupId,
    fields,
    filters,
    programNames,
    sortKey,
    sortDir,
    searchQuery,
  });

  const percentile = useMemo(() => buildPercentileFn(grouped), [grouped]);
  const programs = useMemo(() => programChoices(grouped, programNames), [grouped, programNames]);

  const pagination = usePagination<Lead>({ items: searched });
  const { items, state, goToFirstPage, goToPrevPage, goToNextPage, goToLastPage, setPageSize } =
    pagination;

  const selection = useContactSelection(searched, items);
  const selectedLeads = selection.resolveSelected();

  // Clear the ticks whenever what the list shows changes (group, filters, sort or search), so a bulk action never
  // runs on people the user can no longer see.
  useEffect(() => {
    selection.deselectAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey]);

  const setFilters = useCallback(
    (next: QuickFilterState) => setSearchParams(writeFilters(searchParams, next), { replace: true }),
    [searchParams, setSearchParams]
  );

  const selectGroup = useCallback(
    (id: string) => {
      const next = new URLSearchParams(searchParams);
      if (id === ALL_GROUP_ID) next.delete("group");
      else next.set("group", id);
      next.delete("page");
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handleSaveGroup = useCallback(
    async (data: CreateGroupData, id: string | null) => {
      const saved = id
        ? await firestoreGroupsApi.update(id, data)
        : await firestoreGroupsApi.create(data);
      await loadGroups();
      setBuilderOpen(false);
      setEditingGroup(null);
      if (saved) selectGroup(saved.id);
    },
    [loadGroups, selectGroup]
  );

  const handleDeleteGroup = useCallback(
    async (group: Group) => {
      if (!window.confirm(`Delete the group "${group.name}"? This can't be undone. Your contacts are not affected.`)) return;
      const ok = await firestoreGroupsApi.delete(group.id);
      if (!ok) {
        toast.error("Couldn't delete group", "Please try again.");
        return;
      }
      if (activeGroupId === group.id) selectGroup(ALL_GROUP_ID);
      await loadGroups();
      toast.success("Group deleted");
    },
    [activeGroupId, selectGroup, loadGroups, toast]
  );

  const handleSort = useCallback((key: string) => {
    setSortKey((prevKey) => {
      if (prevKey === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        return key;
      }
      setSortDir("asc");
      return key;
    });
  }, []);

  const handleSaveColumns = useCallback(
    async (cols: ColumnDef[]) => {
      setColumns(cols);
      setColumnEditorOpen(false);
      if (userId) await firestoreColumnLayoutsApi.save(userId, activeGroupId, cols);
    },
    [userId, activeGroupId]
  );

  const setView = useCallback(
    (v: "list" | "card") => {
      const next = new URLSearchParams(searchParams);
      if (v === "card") next.set("view", "card");
      else next.delete("view");
      next.delete("page");
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handleCardStageChange = useCallback(
    async (leadId: string, newStage: string, lostReason?: string) => {
      try {
        await firestoreLeadsApi.changeStage(
          leadId,
          newStage as Lead["stage"],
          userId ?? "",
          userName,
          lostReason
        );
        await refresh();
      } catch (e) {
        console.error("Card stage change failed:", e);
        await refresh();
      }
    },
    [userId, userName, refresh]
  );

  const handleLeadClick = useCallback(
    (leadId: string) => navigate(`/admin/crm/contacts/${leadId}`, { state: { from: location.pathname + location.search, label: "Back to Contacts" } }),
    [navigate, location.pathname, location.search]
  );

  const actor = useMemo(() => ({ uid: userId ?? "", name: userName }), [userId, userName]);

  // Status and Assigned saves: keep the row in place, show the saved contact at once, report a failure.
  const handleStatusChange = useCallback(
    async (lead: Lead, next: string) => {
      try {
        const saved = await setLeadStatus(lead, next, actor);
        keepInPlace(lead);
        patchLead(saved);
      } catch (e: unknown) {
        toast.error("Couldn't save the status", e instanceof Error ? e.message : "Please try again.");
        throw e;
      }
    },
    [actor, keepInPlace, patchLead, toast]
  );

  const handleAssigneeChange = useCallback(
    async (lead: Lead, who: Assignee | null) => {
      try {
        const saved = await setLeadAssignee(lead, who, actor);
        keepInPlace(lead);
        patchLead(saved);
      } catch (e: unknown) {
        toast.error("Couldn't save who it is assigned to", e instanceof Error ? e.message : "Please try again.");
        throw e;
      }
    },
    [actor, keepInPlace, patchLead, toast]
  );

  const cellContext = useMemo<CellContext>(
    () => ({ programNames, statusOptions, onStatusChange: handleStatusChange }),
    [programNames, statusOptions, handleStatusChange]
  );

  const handleRefresh = useCallback(() => {
    releaseRows();
    void refresh();
  }, [releaseRows, refresh]);

  const peekLead = peekId ? leads.find((l) => l.id === peekId) ?? null : null;
  const filtering = isFiltering(filters) || !!activeGroup || !!searchQuery.trim();

  return (
    <div className="px-4 sm:px-5 py-5">
      <ListToolbar
        total={filtering ? searched.length : leads.length}
        isCounting={!isFullyLoaded}
        view={view}
        onView={setView}
        onNewContact={() => navigate("/admin/crm/contacts/new")}
        onImport={() => setImportOpen(true)}
        onDuplicates={() => navigate("/admin/crm/duplicates")}
        onNewGroup={() => {
          setEditingGroup(null);
          setBuilderOpen(true);
        }}
        onEditColumns={() => setColumnEditorOpen(true)}
        onSettings={() => navigate("/admin/crm/settings")}
        pin={activeGroup ? { pinned: isFavorite(activeGroup.id), onToggle: () => toggleFavorite(activeGroup.id) } : null}
      />

      <div className="mb-3">
        {showFindBox ? (
          <FindBox
            leads={leads}
            isFullyLoaded={isFullyLoaded}
            query={searchQuery}
            onQueryChange={setSearchQuery}
            showAsk
            regionLabel={activeRegion === "india" ? "the India CRM" : "the US CRM"}
          />
        ) : (
          // Fallback when the find box is switched off: the plain name / email / phone search.
          <label className="relative block max-w-xl">
            <span className="sr-only">Search contacts</span>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") setSearchQuery(""); }}
              placeholder="Search name, email, phone…"
              className="w-full h-10 pl-9 pr-3 text-sm rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)] focus:outline-none focus:border-[var(--on-blue)]"
            />
          </label>
        )}
      </div>

      {/* Filter row, or the bulk bar while rows are ticked */}
      <div className="flex flex-wrap items-center gap-2 rounded-t-lg border bg-[var(--on-surface)] border-[var(--on-border)] px-3 py-2.5 min-h-[3.5rem]">
        {selection.count > 0 ? (
          <>
            <span className="text-sm font-medium text-[var(--on-text)]">
              {selection.count.toLocaleString()} selected
            </span>
            <ActionsMenu
              selectedLeads={selectedLeads}
              count={selection.count}
              userId={userId ?? ""}
              userName={userName}
              columns={columns}
              fields={fields}
              onRefresh={refresh}
              onClearSelection={selection.deselectAll}
              programNames={programNames}
            />
            <button
              type="button"
              onClick={selection.deselectAll}
              className="inline-flex items-center gap-1 h-9 px-2 text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)] rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear selection
            </button>
          </>
        ) : (
          <>
            <QuickFilters
              value={filters}
              onChange={setFilters}
              statusOptions={(statusOptions ?? []).map((o) => o.value)}
              programs={programs}
            />
            <div className="flex items-center gap-1.5">
              <span className="text-sm text-[var(--on-text-muted)]">Group:</span>
              <GroupDropdown
                groups={groups}
                activeGroupId={activeGroupId}
                onSelect={selectGroup}
                onNewGroup={() => {
                  setEditingGroup(null);
                  setBuilderOpen(true);
                }}
                onEditGroup={(g) => {
                  setEditingGroup(g);
                  setBuilderOpen(true);
                }}
                onDeleteGroup={handleDeleteGroup}
                isFavorite={isFavorite}
                toggleFavorite={toggleFavorite}
              />
            </div>
          </>
        )}
        <div className="ml-auto flex items-center gap-2 text-[var(--on-text-muted)]">
          {filtering && selection.count === 0 && (
            <span className="text-sm tabular-nums" aria-live="polite">
              Showing {searched.length.toLocaleString()}
            </span>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            title="Refresh contacts"
            aria-label="Refresh contacts"
            className="p-2 rounded-lg hover:text-[var(--on-text)] hover:bg-[var(--on-row-hover)] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)]"
          >
            <RefreshCw className={"w-4 h-4 " + (loading ? "animate-spin" : "")} />
          </button>
        </div>
      </div>

      {view === "card" ? (
        <div className="mt-3">
          <PipelineKanbanBoard
            leads={searched}
            onStageChange={handleCardStageChange}
            onLeadClick={handleLeadClick}
            isLoading={loading}
          />
        </div>
      ) : (
        <>
          <ContactsTable
            leads={items}
            columns={columns}
            fields={fields}
            percentile={percentile}
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            loading={loading}
            error={error}
            onRowClick={(lead) => handleLeadClick(lead.id)}
            onPeek={(lead) => setPeekId(lead.id)}
            isRowSelected={selection.isSelected}
            onToggleRow={selection.toggleRow}
            cellContext={cellContext}
            emptyText={filtering ? "No contacts match these filters." : "No contacts yet."}
            selectionHeader={
              <SelectionMenu
                pageCount={items.length}
                groupCount={searched.length}
                isAllPageSelected={selection.isAllPageSelected}
                onToggleAllOnPage={selection.toggleAllOnPage}
                onAllInGroup={selection.selectAllInGroup}
                onAllOnPage={selection.selectAllOnPage}
                onDeselectAll={selection.deselectAll}
              />
            }
          />

          <PaginationFooter
            state={state}
            onFirst={goToFirstPage}
            onPrev={goToPrevPage}
            onNext={goToNextPage}
            onLast={goToLastPage}
            onPageSize={setPageSize}
            pageSizeOptions={RECORDS_PER_PAGE_OPTIONS}
          />
        </>
      )}

      {builderOpen && userId && (
        <GroupConditionBuilder
          group={editingGroup}
          fields={fields}
          currentUserId={userId}
          onSave={handleSaveGroup}
          onClose={() => {
            setBuilderOpen(false);
            setEditingGroup(null);
          }}
        />
      )}

      {columnEditorOpen && (
        <ColumnEditorModal
          columns={columns}
          fields={fields}
          onSave={handleSaveColumns}
          onClose={() => setColumnEditorOpen(false)}
        />
      )}

      {peekLead && (
        <ContactPanel
          lead={peekLead}
          programNames={programNames}
          statusOptions={statusOptions}
          onStatusChange={handleStatusChange}
          onAssigneeChange={handleAssigneeChange}
          onOpenRecord={(id) => {
            setPeekId(null);
            handleLeadClick(id);
          }}
          onClose={() => setPeekId(null)}
          userId={userId ?? ""}
          userName={userName}
        />
      )}

      <LeadCSVImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={() => {
          setImportOpen(false);
          void refresh();
        }}
        userId={userId ?? ""}
      />
    </div>
  );
}
