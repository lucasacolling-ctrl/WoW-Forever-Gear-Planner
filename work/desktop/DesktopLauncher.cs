using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;

internal static class DesktopLauncher
{
    [STAThread]
    private static int Main()
    {
        string smoke = Environment.GetEnvironmentVariable("FEL_LEDGER_SMOKE_FILE");
        try
        {
            string local = string.IsNullOrEmpty(smoke)
                ? Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
                : Path.GetDirectoryName(Path.GetFullPath(smoke));
            string cache = Path.Combine(local, "FelLedgerDesktop");
            string runtime = Path.Combine(cache, "desktop-20261207-spec-planning-electron45.6.1");
            Directory.CreateDirectory(cache);

            if (!File.Exists(Path.Combine(runtime, "electron.exe")))
                InstallRuntime(cache, runtime);

            var start = new ProcessStartInfo(Path.Combine(runtime, "electron.exe"))
            {
                WorkingDirectory = runtime,
                UseShellExecute = false
            };
            using (Process process = Process.Start(start))
            {
                if (string.IsNullOrEmpty(smoke))
                    return 0;
                process.WaitForExit();
                return process.ExitCode;
            }
        }
        catch (Exception error)
        {
            if (!string.IsNullOrEmpty(smoke))
                File.WriteAllText(smoke, error.ToString());
            else
                MessageBox.Show(error.Message, "WoW Forever Gear Planner could not start",
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    private static void InstallRuntime(string cache, string runtime)
    {
        string staging = Path.Combine(cache, "extract-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(staging);
        try
        {
            using (Stream embedded = Assembly.GetExecutingAssembly().GetManifestResourceStream("FelLedger.Runtime"))
            using (var archive = new ZipArchive(embedded, ZipArchiveMode.Read))
            {
                string prefix = Path.GetFullPath(staging) + Path.DirectorySeparatorChar;
                foreach (ZipArchiveEntry entry in archive.Entries)
                {
                    string destination = Path.GetFullPath(Path.Combine(staging, entry.FullName));
                    if (!destination.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidDataException("Invalid path in the packaged runtime.");
                    if (string.IsNullOrEmpty(entry.Name))
                        continue;
                    Directory.CreateDirectory(Path.GetDirectoryName(destination));
                    entry.ExtractToFile(destination);
                }
            }
            try { Directory.Move(staging, runtime); }
            catch (IOException) { if (!File.Exists(Path.Combine(runtime, "electron.exe"))) throw; }
        }
        finally
        {
            if (Directory.Exists(staging) && Path.GetFullPath(staging).StartsWith(
                Path.GetFullPath(cache) + Path.DirectorySeparatorChar + "extract-", StringComparison.OrdinalIgnoreCase))
                Directory.Delete(staging, true);
        }
    }
}

