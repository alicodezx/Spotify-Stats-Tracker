import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'

export function SearchField({ value, onChange, placeholder, label = 'Search' }: { value: string; onChange: (value: string) => void; placeholder: string; label?: string }) {
  return (
    <label className="search-field">
      <span className="sr-only">{label}</span>
      <Search size={16} aria-hidden="true" />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
      {value ? <button type="button" onClick={() => onChange('')} aria-label="Clear search"><X size={15} /></button> : null}
    </label>
  )
}

export function SelectField({ value, onChange, label, options }: { value: string; onChange: (value: string) => void; label: string; options: Array<{ value: string; label: string }> }) {
  return (
    <label className="select-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
    </label>
  )
}

export function Pagination({ page, totalPages, onChange, total, start, end }: { page: number; totalPages: number; onChange: (page: number) => void; total: number; start: number; end: number }) {
  if (totalPages <= 1) return <div className="pagination pagination--single"><span>Showing {total} items</span></div>
  return (
    <div className="pagination">
      <span>Showing {start + 1}–{end} of {total} items</span>
      <div>
        <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={16} /></button>
        <span>Page {page} of {totalPages}</span>
        <button type="button" onClick={() => onChange(page + 1)} disabled={page >= totalPages} aria-label="Next page"><ChevronRight size={16} /></button>
      </div>
    </div>
  )
}
