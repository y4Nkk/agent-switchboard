using System;
using System.Globalization;

namespace AgentSwitchboard.Installer
{
    internal sealed class InstallerText
    {
        private readonly bool chinese = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "zh";

        internal string WindowTitle { get { return InstallerProductMetadata.ProductName; } }
        internal string InstallLocation { get { return T("安装位置", "Install location"); } }
        internal string ChooseLocation { get { return T("浏览…", "Browse…"); } }
        internal string ChooseInstallLocation { get { return T("选择安装位置", "Choose install location"); } }
        internal string AdministratorScope
        {
            get { return T("供此电脑的所有用户使用，需要管理员权限。", "For all users of this PC. Administrator approval required."); }
        }

        internal string Install { get { return T("安装", "Install"); } }
        internal string Update { get { return T("更新", "Update"); } }
        internal string Retry { get { return T("重试", "Try again"); } }
        internal string Later { get { return T("稍后", "Later"); } }
        internal string Close { get { return T("关闭", "Close"); } }
        internal string BusyClose { get { return T("操作完成后可关闭", "You can close this window when the operation finishes"); } }

        internal string ErrorInformation { get { return T("错误信息", "Error information"); } }
        internal string CopyDiagnostic { get { return T("复制诊断信息", "Copy diagnostics"); } }
        internal string CopiedDiagnostic { get { return T("已复制", "Copied"); } }
        internal string CopyDiagnosticFailed { get { return T("复制失败，请重试", "Copy failed. Try again."); } }

        internal string ReadyTitle(bool update)
        {
            return (update ? Update : Install) + " " + WindowTitle;
        }

        internal string InstallingTitle(bool update, InstallPhase phase)
        {
            switch (phase)
            {
                case InstallPhase.RuntimeDownload:
                    return T("正在下载 WebView2", "Downloading WebView2");
                case InstallPhase.RuntimeInstall:
                    return T("正在安装 WebView2", "Installing WebView2");
                default:
                    return (update ? T("正在更新", "Updating") : T("正在安装", "Installing")) + " " + WindowTitle;
            }
        }

        internal string CompleteTitle(bool update)
        {
            return update ? T("更新完成", "Update complete") : T("安装完成", "Installation complete");
        }

        internal string LaunchAction(bool update, bool retry)
        {
            if (retry) return update ? T("重试重启", "Retry restart") : T("重试打开", "Retry opening");
            return update ? T("立即重启", "Restart now") : T("打开应用", "Open app");
        }

        internal string LaunchingTitle(bool update)
        {
            return update ? T("正在重启应用", "Restarting the app") : T("正在打开应用", "Opening the app");
        }

        internal string LaunchFailureTitle(bool update)
        {
            return update ? T("无法重启应用", "Unable to restart the app") : T("无法打开应用", "Unable to open the app");
        }

        internal string FailureTitle(Exception error)
        {
            var installerError = error as InstallerException;
            if (installerError == null) return T("安装未完成", "Installation did not complete");

            switch (installerError.Kind)
            {
                case InstallerFailureKind.TemporaryWorkspace:
                    return T("无法准备安装空间", "Unable to prepare setup");
                case InstallerFailureKind.InvalidDirectory:
                    return T("安装位置无效", "Invalid install location");
                case InstallerFailureKind.WebViewRuntime:
                    return T("无法准备安装环境", "Unable to prepare setup");
                case InstallerFailureKind.ElevationDeclined:
                    return T("已取消安装", "Installation cancelled");
                default:
                    return T("安装未完成", "Installation did not complete");
            }
        }

        internal string FailureStatus(Exception error, bool canChooseLocation)
        {
            var installerError = error as InstallerException;
            if (installerError == null)
                return T("请重试，或重新下载安装包。", "Try again or download the installer again.");

            switch (installerError.Kind)
            {
                case InstallerFailureKind.TemporaryWorkspace:
                    return T("请检查临时文件夹和剩余磁盘空间。", "Check the temporary folder and available disk space.");
                case InstallerFailureKind.InvalidDirectory:
                    return canChooseLocation
                        ? T("请选择可写入的应用文件夹。", "Choose a writable application folder.")
                        : T("请检查原安装位置，然后重新运行安装程序。", "Check the existing install location, then run the installer again.");
                case InstallerFailureKind.WebViewRuntime:
                    return T("请检查网络连接，或先安装 Microsoft Edge WebView2 Runtime。", "Check the network connection or install Microsoft Edge WebView2 Runtime.");
                case InstallerFailureKind.EngineLaunch:
                    return T("无法启动安装引擎，请重新下载安装包。", "The installation engine could not start. Download the installer again.");
                case InstallerFailureKind.EngineExecution:
                    return T("请关闭占用安装文件的程序，并检查安装位置的写入权限。", "Close programs using the installation files and check that the location is writable.");
                case InstallerFailureKind.ElevationDeclined:
                    return T("重试时，请在 Windows 权限请求中选择“是”。", "Approve the Windows request for administrator permission when you retry.");
                default:
                    return String.Empty;
            }
        }

        internal string Diagnostic(Exception error)
        {
            var installerError = error as InstallerException;
            string code = installerError != null && installerError.ExitCode.HasValue
                ? T("安装引擎返回代码：", "Installation engine exit code: ")
                    + installerError.ExitCode.Value + Environment.NewLine
                : String.Empty;
            return code + T("详细信息：", "Details: ") + error.ToString();
        }

        internal string StartupFailure(Exception error)
        {
            if (error is ArgumentException)
                return T("安装程序参数无效。请直接运行安装程序，或从 Agent Switchboard 中启动更新。", "The installer arguments are not valid. Run the installer directly, or start the update from Agent Switchboard.");
            return T("安装程序无法启动。请重新下载安装包后再试。", "The installer could not start. Download the installer again and try again.");
        }

        private string T(string zh, string en)
        {
            return chinese ? zh : en;
        }
    }
}
