import { type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/common/EmptyState";
import { SkeletonTable } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils/cn";
import type { SortOrder } from "@/types/common";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  accessor?: (row: T) => ReactNode;
  sortable?: boolean;
  className?: string;
  headerClassName?: string;
  width?: string;
  align?: "left" | "center" | "right";
}

interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  sortBy?: string;
  sortOrder?: SortOrder;
  onSort?: (key: string, order: SortOrder) => void;
  className?: string;
}

const ALIGN_CLASS = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;

export function DataTable<T>({
  data,
  columns,
  getRowId,
  loading = false,
  emptyTitle = "No data",
  emptyDescription,
  onRowClick,
  sortBy,
  sortOrder,
  onSort,
  className,
}: DataTableProps<T>) {
  const handleSort = (key: string) => {
    if (!onSort) return;
    if (sortBy === key) {
      onSort(key, sortOrder === "asc" ? "desc" : "asc");
    } else {
      onSort(key, "asc");
    }
  };

  if (loading) {
    return <SkeletonTable rows={5} />;
  }

  if (!data.length) {
    return (
      <EmptyState title={emptyTitle} description={emptyDescription} />
    );
  }

  return (
    <div className={cn("rounded-lg border border-border", className)}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((col) => {
              const isSorted = sortBy === col.key;
              const alignClass = ALIGN_CLASS[col.align ?? "left"];
              return (
                <TableHead
                  key={col.key}
                  style={col.width ? { width: col.width } : undefined}
                  className={cn(
                    alignClass,
                    col.sortable && onSort && "cursor-pointer select-none",
                    col.headerClassName,
                  )}
                  onClick={
                    col.sortable && onSort ? () => handleSort(col.key) : undefined
                  }
                >
                  <span className="inline-flex items-center gap-1.5">
                    {col.header}
                    {col.sortable && onSort && (
                      <SortIcon
                        active={isSorted}
                        order={isSorted ? sortOrder : undefined}
                      />
                    )}
                  </span>
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((row) => (
            <TableRow
              key={getRowId(row)}
              interactive={!!onRowClick}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((col) => (
                <TableCell
                  key={col.key}
                  className={cn(
                    ALIGN_CLASS[col.align ?? "left"],
                    col.className,
                  )}
                >
                  {col.accessor
                    ? col.accessor(row)
                    : ((row as Record<string, ReactNode>)[col.key] as ReactNode) ??
                      null}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function SortIcon({
  active,
  order,
}: {
  active: boolean;
  order?: SortOrder;
}) {
  if (!active) {
    return <ArrowUpDown className="h-3 w-3 opacity-40" />;
  }
  return order === "asc" ? (
    <ArrowUp className="h-3 w-3 text-primary" />
  ) : (
    <ArrowDown className="h-3 w-3 text-primary" />
  );
}