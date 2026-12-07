"use client";
import { PageHeading } from "@/components/layout/PageHeading";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AppButton,
  AppCard,
  AppPagination,
  AppQueryState,
  AppInput,
  AppSelect,
  AppTabs,
  AppTabsList,
  AppTabsTrigger,
  AppViewModeToggle,
} from "@blynta/ui";
import { homeCreationHref } from "@/components/layout/routes";
import { useViewMode } from "@/features/dashboard/use-view-mode";
import { Search, ArrowDownUp } from "lucide-react";
import { ClipsLibrarySkeleton } from "@/features/jobs/components/ClipsLibrarySkeleton";
import styles from "@/features/jobs/components/ClipsLibrary.module.css";
import { useStudioClips } from "./queries";
import { StudioClipCard, StudioClipList } from "./StudioClipCard";
export function StudioLanding() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useViewMode("blynta_studio_view_mode");
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const clips = useStudioClips(query, sort, page, true, filter);
  const changing = clips.isPlaceholderData || search.trim() !== query;
  return (
    <section
      className={styles.library}
      aria-labelledby="studio-library-heading"
    >
      <PageHeading
        id="studio-library-heading"
        className={styles.heading}
        titleClassName=""
        title="AI Studio"
        description="Choose a clip to open its editing workspace."
      />

      <div
        className="workspace-glass-panel mb-6 flex flex-wrap items-center gap-3 rounded-2xl p-3 [--toolbar-height:var(--control-size-md)] sm:p-4"
        aria-label="Clip filters"
      >
        <AppTabs
          value={filter}
          onValueChange={(value) => {
            setFilter(value);
            setPage(1);
          }}
        >
          <AppTabsList
            variant="primary"
            size="lg"
            aria-label="Filter clips by editing status"
          >
            <AppTabsTrigger variant="primary" size="lg" value="all">
              All Clips
            </AppTabsTrigger>
            <AppTabsTrigger variant="primary" size="lg" value="edited">
              Edited
            </AppTabsTrigger>
          </AppTabsList>
        </AppTabs>
        <div className="order-last min-w-0 basis-full md:order-none md:ml-auto md:max-w-sm md:flex-1">
          <AppInput
            aria-label="Search clips"
            placeholder="Search clips..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={100}
            prefixIcon={<Search className="size-4" />}
            className="workspace-glass-control"
          />
        </div>
        <div className="min-w-36 flex-1 md:max-w-44 md:flex-none">
          <AppSelect
            value={sort}
            onValueChange={(value) => {
              setSort(value);
              setPage(1);
            }}
            aria-label="Sort clips"
            prefixIcon={<ArrowDownUp className="size-4" />}
            className="workspace-glass-control"
            options={[
              { value: "newest", label: "Newest" },
              { value: "oldest", label: "Oldest" },
            ]}
          />
        </div>
        {viewMode && (
          <AppViewModeToggle
            mode={viewMode}
            onChange={setViewMode}
            iconOnly
            className={`workspace-glass-control ${styles.switcher}`}
          />
        )}
      </div>
      {viewMode === null || (clips.isPending && !clips.data) ? (
        viewMode === "list" ? (
          <StudioClipList clips={[]} loading />
        ) : (
          <ClipsLibrarySkeleton viewMode={viewMode} label="Loading clips" />
        )
      ) : clips.isError && !clips.data ? (
        <AppQueryState
          title="Clips couldn’t be loaded"
          description="Retry to browse your clips."
          retrying={clips.isFetching}
          onRetry={() => void clips.refetch()}
        />
      ) : !clips.data?.items.length ? (
        <AppCard
          useDefaultClasses={false}
          contentClassName="flex flex-col items-center px-6 py-9 text-center"
        >
          <h2 className="text-lg font-bold">
            {query
              ? "No clips match your search"
              : filter === "edited"
                ? "No edited clips yet"
                : "No clips ready to edit"}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {query
              ? "Try another title or clear your search."
              : filter === "edited"
                ? "Choose a clip from All Clips to start editing."
                : "Create clips from a video to edit them with AI."}
          </p>
          {query ? (
            <AppButton
              className="mt-5"
              variant="outline"
              onClick={() => {
                setSearch("");
                setQuery("");
                setPage(1);
              }}
            >
              Clear search
            </AppButton>
          ) : filter === "edited" ? (
            <AppButton
              className="mt-5"
              variant="outline"
              onClick={() => {
                setFilter("all");
                setPage(1);
              }}
            >
              Show all clips
            </AppButton>
          ) : (
            <AppButton
              className="mt-5"
              nativeButton={false}
              render={<Link href={homeCreationHref} />}
            >
              Create Clips
            </AppButton>
          )}
        </AppCard>
      ) : (
        <div className="space-y-6">
          <div aria-busy={clips.isFetching} inert={changing}>
            {viewMode === "list" ? (
              <StudioClipList clips={clips.data.items} />
            ) : (
              <ul className={styles.grid}>
                {clips.data.items.map((clip) => (
                  <li key={clip._id}>
                    <StudioClipCard clip={clip} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <AppPagination
            variant="activity"
            itemLabel="clips"
            total={clips.data.total}
            pageSize={12}
            visibleCount={clips.data.items.length}
            page={page}
            totalPages={clips.data.totalPages}
            disabled={clips.isFetching || changing}
            onPageChange={setPage}
          />
        </div>
      )}
      {clips.isFetching && clips.data && (
        <p role="status" className="text-xs text-muted-foreground">
          Updating clips…
        </p>
      )}
      {clips.isError && clips.data && (
        <p role="alert" className="text-sm text-muted-foreground">
          Couldn’t refresh your clips.{" "}
          <AppButton
            variant="link"
            size="sm"
            onClick={() => void clips.refetch()}
          >
            Try again
          </AppButton>
        </p>
      )}
    </section>
  );
}
