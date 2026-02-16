"use client";

import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDatabase } from "@/hooks/useApi";
import { useProject } from "@/contexts/ProjectContext";
import { Database } from "lucide-react";

interface TableData {
  rows: Record<string, unknown>[];
  total: number;
}

interface QueryResult {
  result: Record<string, unknown>[];
  rowCount: number;
  duration: number;
}

export default function DatabasePage() {
  const { currentProject, isLoading: projectLoading, isAuthenticated } = useProject();
  const {
    tables,
    loading,
    error,
    fetchTables,
    createTable,
    deleteTable,
    getData,
    insertRow,
    deleteRow,
    executeQuery,
    refreshSchema,
  } = useDatabase();

  // Dialog states
  const [createTableOpen, setCreateTableOpen] = useState(false);
  const [viewDataOpen, setViewDataOpen] = useState(false);
  const [sqlEditorOpen, setSqlEditorOpen] = useState(false);
  const [addRowOpen, setAddRowOpen] = useState(false);

  // Form states
  const [newTableName, setNewTableName] = useState("");
  const [newColumns, setNewColumns] = useState([
    { name: "id", type: "uuid", nullable: false, default: "gen_random_uuid()", primaryKey: true },
  ]);
  const [enableRls, setEnableRls] = useState(true);

  // View data state
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [tableData, setTableData] = useState<TableData | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  // SQL Editor state
  const [sqlQuery, setSqlQuery] = useState("SELECT * FROM profiles LIMIT 10;");
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  const [queryHistory, setQueryHistory] = useState<Array<{ query: string; time: string; rows: number }>>([]);

  // Add row state
  const [newRowData, setNewRowData] = useState<Record<string, string>>({});

  // Fetch tables when project is ready (authenticated + project selected)
  useEffect(() => {
    if (isAuthenticated && currentProject) {
      fetchTables();
    }
  }, [isAuthenticated, currentProject, fetchTables]);

  // Calculate stats from tables using useMemo instead of useEffect
  const stats = useMemo(() => {
    // Defensive check: ensure tables is an array before accessing
    if (!Array.isArray(tables) || tables.length === 0) {
      return { tableCount: 0, totalRows: 0, sizeBytes: 0, connectionCount: 0 };
    }
    const totalRows = tables.reduce((sum, t) => sum + (t?.rowCount ?? 0), 0);
    const sizeBytes = tables.reduce((sum, t) => sum + (t?.sizeBytes ?? 0), 0);
    return {
      tableCount: tables.length,
      totalRows,
      sizeBytes,
      connectionCount: 3, // This would come from a separate API call
    };
  }, [tables]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const handleCreateTable = async () => {
    if (!newTableName.trim()) return;

    const result = await createTable({
      name: newTableName.toLowerCase().replace(/\s+/g, "_"),
      columns: newColumns,
      enableRls,
    });

    if (result) {
      setCreateTableOpen(false);
      setNewTableName("");
      setNewColumns([{ name: "id", type: "uuid", nullable: false, default: "gen_random_uuid()", primaryKey: true }]);
    }
  };

  const handleViewData = async (tableName: string) => {
    setSelectedTable(tableName);
    setDataLoading(true);
    setViewDataOpen(true);

    const data = await getData(tableName, { limit: 100 });
    if (data) {
      setTableData(data);
    }
    setDataLoading(false);
  };

  const handleExecuteQuery = async () => {
    const startTime = Date.now();
    const result = await executeQuery(sqlQuery);

    if (result) {
      const duration = Date.now() - startTime;
      setQueryResult(result);
      setQueryHistory((prev) => [
        { query: sqlQuery, time: `${duration}ms`, rows: result.rowCount },
        ...prev.slice(0, 9),
      ]);
    }
  };

  const handleRefreshSchema = async () => {
    await refreshSchema();
  };

  const handleAddRow = async () => {
    if (!selectedTable) return;

    const result = await insertRow(selectedTable, newRowData);
    if (result) {
      // Refresh data
      const data = await getData(selectedTable, { limit: 100 });
      if (data) setTableData(data);
      setAddRowOpen(false);
      setNewRowData({});
    }
  };

  const handleDeleteRow = async (tableName: string, rowId: string) => {
    const success = await deleteRow(tableName, rowId);
    if (success && selectedTable === tableName) {
      const data = await getData(tableName, { limit: 100 });
      if (data) setTableData(data);
    }
  };

  const addColumn = () => {
    setNewColumns([...newColumns, { name: "", type: "text", nullable: true, default: "", primaryKey: false }]);
  };

  const updateColumn = (index: number, field: keyof typeof newColumns[0], value: string | boolean) => {
    const updated = [...newColumns];
    updated[index] = { ...updated[index], [field]: value };
    setNewColumns(updated);
  };

  const removeColumn = (index: number) => {
    setNewColumns(newColumns.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Database</h1>
          <p className="text-muted-foreground">Manage your PostgreSQL tables and data</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleRefreshSchema}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh Schema"}
          </Button>
          <Button
            variant="outline"
            onClick={() => setSqlEditorOpen(true)}
          >
            SQL Editor
          </Button>
          <Button
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() => setCreateTableOpen(true)}
          >
            + New Table
          </Button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/50 rounded-lg text-destructive">
          {error}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Tables</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{stats.tableCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Rows</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{stats.totalRows.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Database Size</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{formatBytes(stats.sizeBytes)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Connections</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{stats.connectionCount}</div>
            <div className="text-sm text-muted-foreground">of 60 max</div>
          </CardContent>
        </Card>
      </div>

      {/* Tables */}
      <Card>
        <CardHeader>
          <CardTitle>Tables</CardTitle>
          <CardDescription>
            {tables.length} table{tables.length !== 1 ? "s" : ""} in schema
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(projectLoading || (loading && tables.length === 0)) ? (
            <div className="text-center py-8 text-muted-foreground">Loading tables...</div>
          ) : !currentProject ? (
            <div className="text-center py-8 text-muted-foreground">
              Select a project to view tables.
            </div>
          ) : tables.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No tables yet. Create your first table to get started.
            </div>
          ) : (
            <div className="space-y-4">
              {tables.map((table) => (
                <div key={table.name} className="border border-border rounded-lg overflow-hidden">
                  <div className="flex items-center justify-between p-4 bg-muted/50">
                    <div className="flex items-center gap-3">
                      <Database className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <code className="text-emerald-600 dark:text-emerald-400 font-mono">{table.name}</code>
                        <div className="text-sm text-muted-foreground">
                          {table.rowCount} rows • {formatBytes(table.sizeBytes)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="border-emerald-500/50 text-emerald-600 dark:text-emerald-400">
                        RLS Enabled
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleViewData(table.name)}
                      >
                        View Data
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-destructive/50 text-destructive hover:bg-destructive/10"
                        onClick={() => deleteTable(table.name)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                  <div className="p-4">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 text-muted-foreground font-medium">Column</th>
                          <th className="text-left py-2 text-muted-foreground font-medium">Type</th>
                          <th className="text-left py-2 text-muted-foreground font-medium">Nullable</th>
                          <th className="text-left py-2 text-muted-foreground font-medium">Default</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(table.columns || []).map((col) => (
                          <tr key={col.name} className="border-b border-border/50">
                            <td className="py-2">
                              <code className="text-foreground font-mono text-xs">{col.name}</code>
                              {col.primaryKey && (
                                <Badge className="ml-2 bg-amber-500/20 text-amber-600 dark:text-amber-400 border-0 text-xs">
                                  PK
                                </Badge>
                              )}
                            </td>
                            <td className="py-2 text-muted-foreground">{col.type}</td>
                            <td className="py-2">
                              {col.nullable ? (
                                <span className="text-muted-foreground">Yes</span>
                              ) : (
                                <span className="text-amber-600 dark:text-amber-400">NOT NULL</span>
                              )}
                            </td>
                            <td className="py-2">
                              <code className="text-muted-foreground text-xs">{col.default || "-"}</code>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Queries */}
      {queryHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Queries</CardTitle>
            <CardDescription>Last executed SQL queries</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {queryHistory.map((q, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <code className="text-foreground/80 text-sm font-mono truncate flex-1 mr-4">
                    {q.query}
                  </code>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>{q.time}</span>
                    <span>{q.rows} rows</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Table Dialog */}
      <Dialog open={createTableOpen} onOpenChange={setCreateTableOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Table</DialogTitle>
            <DialogDescription>
              Define your table schema with columns and constraints.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-96 overflow-y-auto">
            <div className="space-y-2">
              <Label>Table Name</Label>
              <Input
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
                placeholder="my_table"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Columns</Label>
                <Button size="sm" variant="outline" onClick={addColumn}>
                  + Add Column
                </Button>
              </div>
              {newColumns.map((col, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <Input
                    value={col.name}
                    onChange={(e) => updateColumn(i, "name", e.target.value)}
                    placeholder="column_name"
                    className="flex-1"
                  />
                  <select
                    value={col.type}
                    onChange={(e) => updateColumn(i, "type", e.target.value)}
                    className="bg-background border border-input text-foreground rounded px-2 py-2"
                  >
                    <option value="uuid">uuid</option>
                    <option value="text">text</option>
                    <option value="integer">integer</option>
                    <option value="bigint">bigint</option>
                    <option value="boolean">boolean</option>
                    <option value="timestamptz">timestamptz</option>
                    <option value="jsonb">jsonb</option>
                    <option value="vector(1536)">vector(1536)</option>
                  </select>
                  <label className="flex items-center gap-1 text-muted-foreground text-sm">
                    <input
                      type="checkbox"
                      checked={!col.nullable}
                      onChange={(e) => updateColumn(i, "nullable", !e.target.checked)}
                      className="rounded"
                    />
                    NOT NULL
                  </label>
                  {i > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeColumn(i)}
                      className="text-destructive hover:text-destructive/80"
                    >
                      ×
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="enableRls"
                checked={enableRls}
                onChange={(e) => setEnableRls(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="enableRls">
                Enable Row Level Security (RLS)
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCreateTableOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateTable}
              disabled={!newTableName.trim() || loading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {loading ? "Creating..." : "Create Table"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Data Dialog */}
      <Dialog open={viewDataOpen} onOpenChange={setViewDataOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Data: {selectedTable}</span>
              <Button
                size="sm"
                onClick={() => setAddRowOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                + Add Row
              </Button>
            </DialogTitle>
            <DialogDescription>
              {tableData?.total || 0} total rows
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-auto max-h-96">
            {dataLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading data...</div>
            ) : tableData && tableData.rows.length > 0 ? (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background">
                  <tr className="border-b border-border">
                    {Object.keys(tableData.rows[0]).map((key) => (
                      <th key={key} className="text-left py-2 px-2 text-muted-foreground font-medium">
                        {key}
                      </th>
                    ))}
                    <th className="text-right py-2 px-2 text-muted-foreground font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tableData.rows.map((row, i) => (
                    <tr key={i} className="border-b border-border/50">
                      {Object.entries(row).map(([key, value]) => (
                        <td key={key} className="py-2 px-2 text-foreground">
                          <code className="text-xs">
                            {typeof value === "object" ? JSON.stringify(value) : String(value ?? "null")}
                          </code>
                        </td>
                      ))}
                      <td className="py-2 px-2 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteRow(selectedTable!, String(row.id))}
                          className="text-destructive hover:text-destructive/80"
                        >
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-8 text-muted-foreground">No data in this table.</div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* SQL Editor Dialog */}
      <Dialog open={sqlEditorOpen} onOpenChange={setSqlEditorOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>SQL Editor</DialogTitle>
            <DialogDescription>
              Execute SQL queries directly on your database.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <textarea
              value={sqlQuery}
              onChange={(e) => setSqlQuery(e.target.value)}
              placeholder="SELECT * FROM profiles;"
              className="w-full h-32 bg-muted border border-input text-foreground font-mono text-sm rounded p-3"
            />
            <Button
              onClick={handleExecuteQuery}
              disabled={loading || !sqlQuery.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {loading ? "Executing..." : "Run Query"}
            </Button>

            {queryResult && (
              <div className="overflow-auto max-h-64 border border-border rounded">
                <div className="p-2 bg-muted text-sm text-muted-foreground">
                  {queryResult.rowCount} rows • {queryResult.duration}ms
                </div>
                {queryResult.result && queryResult.result.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        {Object.keys(queryResult.result[0]).map((key) => (
                          <th key={key} className="text-left py-2 px-2 text-muted-foreground font-medium">
                            {key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {queryResult.result.map((row, i: number) => (
                        <tr key={i} className="border-t border-border">
                          {Object.values(row).map((value, j: number) => (
                            <td key={j} className="py-2 px-2 text-foreground">
                              <code className="text-xs">
                                {typeof value === "object" ? JSON.stringify(value) : String(value ?? "null")}
                              </code>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-4 text-muted-foreground">Query executed successfully.</div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Row Dialog */}
      <Dialog open={addRowOpen} onOpenChange={setAddRowOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Row to {selectedTable}</DialogTitle>
            <DialogDescription>
              Enter values for the new row.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedTable &&
              (tables
                .find((t) => t.name === selectedTable)
                ?.columns || []).filter((c) => !c.default && c.name !== "id")
                .map((col) => (
                  <div key={col.name} className="space-y-2">
                    <Label>
                      {col.name} <span className="text-muted-foreground">({col.type})</span>
                    </Label>
                    <Input
                      value={newRowData[col.name] || ""}
                      onChange={(e) => setNewRowData({ ...newRowData, [col.name]: e.target.value })}
                      placeholder={col.nullable ? "null" : "required"}
                    />
                  </div>
                ))}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddRowOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleAddRow} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {loading ? "Adding..." : "Add Row"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
