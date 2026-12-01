using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Shell;

namespace AgentSwitchboard.Installer
{
    internal enum InstallerViewState
    {
        Ready,
        Installing,
        InstallFailed,
        AwaitingLaunch,
        Launching,
        LaunchFailed,
    }

    internal sealed partial class InstallerWindow : Window
    {
        private readonly InstallerInvocation invocation;
        private readonly InstallerText copy = new InstallerText();
        private InstallationRequest installation;
        private Exception failure;
        private InstallerViewState viewState = InstallerViewState.Ready;

        internal InstallerWindow(InstallerInvocation invocation)
        {
            this.invocation = invocation;
            ExitCode = 1;
            Resources = (ResourceDictionary)LoadInstallerXaml("Theme.xaml");
            ConfigureWindow();
            Content = BuildLayout();
            RenderView();
            SourceInitialized += delegate { ApplySystemMaterial(); };
            Closing += OnClosing;
            PreviewKeyDown += OnPreviewKeyDown;
            Loaded += OnLoaded;
        }

        internal int ExitCode { get; private set; }

        private bool Busy
        {
            get { return viewState == InstallerViewState.Installing || viewState == InstallerViewState.Launching; }
        }

        private bool CanChooseLocation
        {
            get { return !invocation.IsUpdate && !InstallerProductMetadata.UsesMsiEngine; }
        }

        private bool LocationFailed
        {
            get
            {
                var error = failure as InstallerException;
                return error != null && error.Kind == InstallerFailureKind.InvalidDirectory;
            }
        }

        private bool IsUpdateTarget
        {
            get
            {
                return installation != null ? installation.Update
                    : invocation.IsUpdate || InstallerEngine.IsInstalledDirectory(directory.Text);
            }
        }

        private void ConfigureWindow()
        {
            Title = copy.WindowTitle;
            Height = Math.Min(530, SystemParameters.WorkArea.Height - 32);
            Width = Math.Min(742, SystemParameters.WorkArea.Width - 32);
            WindowStartupLocation = WindowStartupLocation.CenterScreen;
            WindowStyle = WindowStyle.None;
            ResizeMode = ResizeMode.CanMinimize;
            Background = BackgroundBrush();
            FontFamily = (FontFamily)Resources["InterfaceFont"];
            UseLayoutRounding = true;
            WindowChrome.SetWindowChrome(this, new WindowChrome
            {
                CaptionHeight = 54,
                ResizeBorderThickness = new Thickness(0),
                CornerRadius = new CornerRadius(0),
                GlassFrameThickness = new Thickness(0),
            });
        }

        private async void OnLoaded(object sender, RoutedEventArgs eventArgs)
        {
            if (viewState != InstallerViewState.Ready) return;
            if (invocation.IsUpdate) await InstallAsync();
            else primary.Focus();
        }

        private async void OnPrimaryClick(object sender, RoutedEventArgs eventArgs)
        {
            switch (viewState)
            {
                case InstallerViewState.Ready:
                case InstallerViewState.InstallFailed:
                    await InstallAsync();
                    break;
                case InstallerViewState.AwaitingLaunch:
                case InstallerViewState.LaunchFailed:
                    LaunchApplication();
                    break;
            }
        }

        private async Task InstallAsync()
        {
            if (viewState != InstallerViewState.Ready && viewState != InstallerViewState.InstallFailed) return;

            ExitCode = 1;
            try
            {
                var request = InstallationRequest.Create(directory.Text, IsUpdateTarget);
                installation = request;
                progressBar.Value = 0;
                SetState(InstallerViewState.Installing);
                await InstallerEngine.Run(
                    request,
                    new Progress<InstallProgress>(progress => OnInstallProgress(request, progress)));
            }
            catch (Exception error)
            {
                Trace.TraceWarning("Application installation: " + error);
                SetState(InstallerViewState.InstallFailed, error);
                return;
            }

            ExitCode = 0;
            SetState(InstallerViewState.AwaitingLaunch);
        }

        private void OnInstallProgress(InstallationRequest request, InstallProgress progress)
        {
            if (viewState != InstallerViewState.Installing || installation != request) return;
            progressBar.Value = progress.Fraction * 100;
            SetStatusTitle(copy.InstallingTitle(request.Update, progress.Phase));
        }

        private void LaunchApplication()
        {
            if (viewState != InstallerViewState.AwaitingLaunch && viewState != InstallerViewState.LaunchFailed) return;
            SetState(InstallerViewState.Launching);
            try { InstallerEngine.Launch(installation.Directory, invocation.ApplicationArguments()); }
            catch (Exception error)
            {
                Trace.TraceWarning("Application launch: " + error);
                SetState(InstallerViewState.LaunchFailed, error);
                return;
            }

            viewState = InstallerViewState.AwaitingLaunch;
            Close();
        }

        private void SetState(InstallerViewState state, Exception error = null)
        {
            viewState = state;
            failure = error;
            errorInfo.IsChecked = false;
            diagnostic.Text = error == null ? String.Empty : copy.Diagnostic(error);
            copyDiagnostic.Content = copy.CopyDiagnostic;
            RenderView();

            if (state == InstallerViewState.AwaitingLaunch) later.Focus();
            else if (LocationFailed && CanChooseLocation) directory.Focus();
            else if (error != null) primary.Focus();
        }

        private void RenderView()
        {
            bool update = IsUpdateTarget;
            bool busy = Busy;
            bool ready = viewState == InstallerViewState.Ready;
            bool installing = viewState == InstallerViewState.Installing;
            bool installFailed = viewState == InstallerViewState.InstallFailed;
            bool launchFailed = viewState == InstallerViewState.LaunchFailed;
            bool installed = launchFailed || viewState == InstallerViewState.AwaitingLaunch
                || viewState == InstallerViewState.Launching;

            SetStatusTitle(StatusTitle(update));
            locationPanel.Visibility = When((ready && !invocation.IsUpdate) || LocationFailed);
            installScope.Visibility = When(ready && InstallerProductMetadata.UsesMsiEngine);
            progressPanel.Visibility = When(installing);
            failureHint.Text = installFailed ? copy.FailureStatus(failure, CanChooseLocation)
                : launchFailed ? copy.CompleteTitle(update) : String.Empty;
            failureHint.Visibility = When(failureHint.Text.Length > 0);
            errorInfo.Visibility = When(failure != null);

            close.IsEnabled = !busy;
            close.ToolTip = busy ? copy.BusyClose : copy.Close;
            AutomationProperties.SetHelpText(close, busy ? copy.BusyClose : String.Empty);

            actionsPanel.Visibility = When(!busy);
            later.Visibility = When(installed);
            primary.IsDefault = !busy && !installed;
            primary.Content = installed ? copy.LaunchAction(update, launchFailed)
                : installFailed ? copy.Retry : update ? copy.Update : copy.Install;
        }

        private string StatusTitle(bool update)
        {
            switch (viewState)
            {
                case InstallerViewState.Ready: return copy.ReadyTitle(update);
                case InstallerViewState.Installing: return copy.InstallingTitle(update, InstallPhase.Application);
                case InstallerViewState.InstallFailed: return copy.FailureTitle(failure);
                case InstallerViewState.AwaitingLaunch: return copy.CompleteTitle(update);
                case InstallerViewState.Launching: return copy.LaunchingTitle(update);
                case InstallerViewState.LaunchFailed: return copy.LaunchFailureTitle(update);
                default: throw new InvalidOperationException("Unsupported installer view state.");
            }
        }

        private void OnPreviewKeyDown(object sender, KeyEventArgs eventArgs)
        {
            if (eventArgs.Key != Key.Escape) return;
            eventArgs.Handled = true;
            if (errorInfo.IsChecked == true)
            {
                errorInfo.IsChecked = false;
                errorInfo.Focus();
                return;
            }
            Close();
        }

        private void OnClosing(object sender, CancelEventArgs eventArgs)
        {
            if (Busy) eventArgs.Cancel = true;
        }

        [System.Runtime.InteropServices.DllImport("dwmapi.dll", PreserveSig = true)]
        private static extern int DwmSetWindowAttribute(
            IntPtr window,
            int attribute,
            ref int value,
            int size);

        private void ApplySystemMaterial()
        {
            var handle = new WindowInteropHelper(this).Handle;
            int round = 2;
            DwmSetWindowAttribute(handle, 33, ref round, sizeof(int));
            int noBorder = unchecked((int)0xFFFFFFFE);
            DwmSetWindowAttribute(handle, 34, ref noBorder, sizeof(int));
        }
    }
}
