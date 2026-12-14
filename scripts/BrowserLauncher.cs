using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

namespace VertexiaGarageCrmBrowser
{
    static class Program
    {
        private static readonly int[] Ports = new int[] { 8080, 8081 };

        [STAThread]
        static void Main()
        {
            try
            {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                int activePort = FindRunningServerPort();

                if (activePort == 0)
                {
                    string nodeExe = FindNodeExecutable(baseDir);
                    string serverJs = Path.Combine(baseDir, "launcher", "lanServer.cjs");

                    if (string.IsNullOrEmpty(nodeExe))
                    {
                        MessageBox.Show(
                            "Bundled Node.js runtime (engine\\node.exe) was not found.\nPlease reinstall Vertexia Garage CRM Browser.",
                            "Vertexia Garage CRM",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Error
                        );
                        return;
                    }

                    if (!File.Exists(serverJs))
                    {
                        MessageBox.Show(
                            "Browser server script (launcher\\lanServer.cjs) was not found.\nPlease reinstall Vertexia Garage CRM Browser.",
                            "Vertexia Garage CRM",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Error
                        );
                        return;
                    }

                    ProcessStartInfo nodePsi = new ProcessStartInfo
                    {
                        FileName = nodeExe,
                        Arguments = "\"" + serverJs + "\" --no-open",
                        WorkingDirectory = baseDir,
                        CreateNoWindow = true,
                        UseShellExecute = false,
                        WindowStyle = ProcessWindowStyle.Hidden
                    };

                    Process.Start(nodePsi);

                    // Wait up to 10 seconds for the local browser HTTP server to listen
                    for (int i = 0; i < 50; i++)
                    {
                        Thread.Sleep(200);
                        activePort = FindRunningServerPort();
                        if (activePort != 0)
                        {
                            break;
                        }
                    }

                    if (activePort == 0)
                    {
                        activePort = 8080;
                    }
                }

                string appUrl = "http://localhost:" + activePort + "/";
                OpenInBrowser(appUrl);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Error launching Vertexia Garage CRM:\n" + ex.Message,
                    "Vertexia Garage CRM",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static int FindRunningServerPort()
        {
            foreach (int port in Ports)
            {
                if (IsGarageServerAlive("http://127.0.0.1:" + port + "/launcher-info"))
                {
                    return port;
                }
            }
            return 0;
        }

        private static bool IsGarageServerAlive(string url)
        {
            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create(url);
                request.Method = "GET";
                request.Timeout = 600;
                request.ReadWriteTimeout = 600;
                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                {
                    if (response.StatusCode != HttpStatusCode.OK) return false;
                    using (Stream stream = response.GetResponseStream())
                    using (StreamReader reader = new StreamReader(stream))
                    {
                        string body = reader.ReadToEnd();
                        return body != null && body.Contains("garage-crm") && body.Contains("\"hasUi\":true");
                    }
                }
            }
            catch
            {
                return false;
            }
        }

        private static string FindNodeExecutable(string baseDir)
        {
            string bundled = Path.Combine(baseDir, "engine", "node.exe");
            if (File.Exists(bundled)) return bundled;

            string rootNode = Path.Combine(baseDir, "node.exe");
            if (File.Exists(rootNode)) return rootNode;

            string sysNode64 = @"C:\Program Files\nodejs\node.exe";
            if (File.Exists(sysNode64)) return sysNode64;

            string sysNode32 = @"C:\Program Files (x86)\nodejs\node.exe";
            if (File.Exists(sysNode32)) return sysNode32;

            return null;
        }

        private static void OpenInBrowser(string targetUrl)
        {
            // Prefer Chrome or Edge explicitly if needed, or default system browser first
            try
            {
                Process.Start(new ProcessStartInfo(targetUrl) { UseShellExecute = true });
                return;
            }
            catch
            {
                // Fallback to explicit Chrome or Edge paths
            }

            string[] browserCandidates = new string[]
            {
                @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe"),
                @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Microsoft\Edge\Application\msedge.exe")
            };

            foreach (string browser in browserCandidates)
            {
                if (File.Exists(browser))
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = browser,
                        Arguments = "\"" + targetUrl + "\"",
                        UseShellExecute = false
                    });
                    return;
                }
            }

            throw new Exception("No supported web browser (Chrome or Edge) was found. Please open " + targetUrl + " manually.");
        }
    }
}
