import * as FileSystem from 'expo-file-system';

function objectToCsv(items) {
    if (!Array.isArray(items) || items.length === 0) return '';
    const keys = Object.keys(items[0]);
    const header = keys.join(',');
    const rows = items.map(row => keys.map(k => {
        const v = row[k] == null ? '' : String(row[k]).replace(/"/g, '""');
        return `"${v}"`;
    }).join(','));
    return [header, ...rows].join('\n');
}

export async function exportCsvToFile(items, filename = null) {
    try {
        const csv = objectToCsv(items);
        if (!csv) return { ok: false, error: 'empty' };
        const dir = `${FileSystem.documentDirectory}cims_exports`;
        try { await FileSystem.makeDirectoryAsync(dir, { intermediates: true }); } catch (_) {}
        const name = filename || `export_${Date.now()}.csv`;
        const path = `${dir}/${name}`;
        await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
        return { ok: true, path };
    } catch (e) {
        console.error('Failed to export CSV:', e);
        return { ok: false, error: e?.message || String(e) };
    }
}

export default { exportCsvToFile };
