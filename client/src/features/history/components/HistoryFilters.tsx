import { Filter, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchInput } from "@/components/common/SearchInput";
import {
  DATE_RANGE_OPTIONS,
  SCAN_TYPE_OPTIONS,
  STATUS_OPTIONS,
  type HistoryFilterState,
} from "../types";
import type { ScanStatus, ScanType } from "@/types/common";

interface HistoryFiltersProps {
  filters: HistoryFilterState;
  onChange: (updates: Partial<HistoryFilterState>) => void;
  onReset: () => void;
  resultCount?: number;
  className?: string;
}

export function HistoryFilters({
  filters,
  onChange,
  onReset,
  resultCount,
  className,
}: HistoryFiltersProps) {
  const hasActiveFilters =
    filters.search !== "" ||
    filters.scanType !== "ALL" ||
    filters.status !== "ALL" ||
    filters.dateRange !== "30d";

  return (
    <div className={className}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <SearchInput
            value={filters.search}
            onChange={(value) => onChange({ search: value, page: 1 })}
            placeholder="Search by URL or domain..."
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Select
            value={filters.scanType}
            onValueChange={(value) =>
              onChange({ scanType: value as ScanType | "ALL", page: 1 })
            }
          >
            <SelectTrigger className="w-full sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCAN_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.status}
            onValueChange={(value) =>
              onChange({ status: value as ScanStatus | "ALL", page: 1 })
            }
          >
            <SelectTrigger className="w-full sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.dateRange}
            onValueChange={(value) =>
              onChange({
                dateRange: value as HistoryFilterState["dateRange"],
                page: 1,
              })
            }
          >
            <SelectTrigger className="w-full sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_RANGE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="col-span-2 sm:col-span-1"
            >
              <X className="mr-1.5 h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {typeof resultCount === "number" && (
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Filter className="h-3 w-3" />
          <span>
            <span className="font-semibold text-foreground tabular-nums">
              {resultCount}
            </span>{" "}
            {resultCount === 1 ? "result" : "results"}
          </span>
        </div>
      )}
    </div>
  );
}