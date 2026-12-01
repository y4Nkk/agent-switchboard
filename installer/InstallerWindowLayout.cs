using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Automation.Peers;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;

namespace AgentSwitchboard.Installer
{
    internal sealed partial class InstallerWindow
    {
        private TextBlock title;
        private TextBlock failureHint;
        private FrameworkElement locationPanel;
        private TextBlock installScope;
        private TextBox directory;
        private FrameworkElement progressPanel;
        private ProgressBar progressBar;
        private FrameworkElement actionsPanel;
        private Button primary;
        private Button later;
        private Button close;
        private ToggleButton errorInfo;
        private TextBox diagnostic;
        private Button copyDiagnostic;

        private FrameworkElement BuildLayout()
        {
            var layout = (FrameworkElement)LoadInstallerXaml("InstallerWindowLayout.xaml");
            ((Image)layout.FindName("BrandMark")).Source = LoadBrandMark();
            title = (TextBlock)layout.FindName("StatusTitle");
            failureHint = (TextBlock)layout.FindName("FailureHint");
            progressPanel = (FrameworkElement)layout.FindName("ProgressPanel");
            progressBar = (ProgressBar)layout.FindName("InstallProgressBar");
            actionsPanel = (FrameworkElement)layout.FindName("ActionsPanel");
            primary = (Button)layout.FindName("PrimaryButton");
            primary.Click += OnPrimaryClick;
            later = (Button)layout.FindName("LaterButton");
            later.Content = copy.Later;
            later.Click += delegate { Close(); };
            close = (Button)layout.FindName("CloseButton");
            AutomationProperties.SetName(close, copy.Close);
            close.Click += delegate { Close(); };
            var browse = BindLocation(layout);
            BindDiagnostics(layout);
            BindButtonGlass(layout, close, primary, later, browse, errorInfo, copyDiagnostic);
            return layout;
        }

        private Button BindLocation(FrameworkElement layout)
        {
            locationPanel = (FrameworkElement)layout.FindName("LocationPanel");
            ((TextBlock)layout.FindName("LocationLabel")).Text = copy.InstallLocation;
            installScope = (TextBlock)layout.FindName("InstallScope");
            installScope.Text = copy.AdministratorScope;
            directory = (TextBox)layout.FindName("InstallDirectory");
            directory.Text = InstallerEngine.DetectDirectory();
            directory.IsReadOnly = !CanChooseLocation;
            directory.TextChanged += delegate
            {
                if (viewState == InstallerViewState.Ready) RenderView();
            };

            var browse = (Button)layout.FindName("BrowseButton");
            browse.Content = copy.ChooseLocation;
            AutomationProperties.SetName(browse, copy.ChooseInstallLocation);
            browse.Visibility = When(CanChooseLocation);
            browse.Click += Browse;
            return browse;
        }

        private void BindDiagnostics(FrameworkElement layout)
        {
            var details = (FrameworkElement)layout.FindName("ErrorDetails");
            errorInfo = (ToggleButton)layout.FindName("ErrorInfoButton");
            errorInfo.ToolTip = copy.ErrorInformation;
            AutomationProperties.SetName(errorInfo, copy.ErrorInformation);
            errorInfo.Checked += delegate
            {
                details.Visibility = Visibility.Visible;
                details.BringIntoView();
            };
            errorInfo.Unchecked += delegate { details.Visibility = Visibility.Collapsed; };

            diagnostic = (TextBox)layout.FindName("DiagnosticText");
            copyDiagnostic = (Button)layout.FindName("CopyDiagnosticButton");
            copyDiagnostic.Content = copy.CopyDiagnostic;
            copyDiagnostic.Click += delegate
            {
                try
                {
                    Clipboard.SetText(diagnostic.Text);
                    copyDiagnostic.Content = copy.CopiedDiagnostic;
                }
                catch (Exception error)
                {
                    Trace.TraceWarning("Copy diagnostic: " + error.Message);
                    copyDiagnostic.Content = copy.CopyDiagnosticFailed;
                }
            };
        }

        private void BindButtonGlass(FrameworkElement layout, params ButtonBase[] buttons)
        {
            var brushes = new ImageBrush[buttons.Length];
            for (int index = 0; index < buttons.Length; index++)
            {
                var brush = new ImageBrush { ViewportUnits = BrushMappingMode.Absolute };
                brushes[index] = brush;
                buttons[index].Resources["ButtonGlassBackdrop"] = brush;
            }

            Size backdropSize = Size.Empty;
            BitmapSource blurredBackdrop = null;
            layout.LayoutUpdated += delegate
            {
                Size size = layout.RenderSize;
                if (size.Width <= 0 || size.Height <= 0) return;
                if (size != backdropSize)
                {
                    backdropSize = size;
                    blurredBackdrop = RenderGlassBackdrop(size);
                }

                for (int index = 0; index < buttons.Length; index++)
                {
                    ButtonBase button = buttons[index];
                    if (!button.IsVisible) continue;
                    Point origin = button.TranslatePoint(new Point(), layout);
                    var viewport = new Rect(-origin.X, -origin.Y, size.Width, size.Height);
                    ImageBrush brush = brushes[index];
                    if (brush.ImageSource != blurredBackdrop) brush.ImageSource = blurredBackdrop;
                    if (brush.Viewport != viewport) brush.Viewport = viewport;
                }
            };
        }

        private BitmapSource RenderGlassBackdrop(Size size)
        {
            var backdrop = new Border
            {
                Background = Background,
                Effect = new BlurEffect { Radius = 18, KernelType = KernelType.Gaussian, RenderingBias = RenderingBias.Quality },
            };
            backdrop.Measure(size);
            backdrop.Arrange(new Rect(size));
            var bitmap = new RenderTargetBitmap(
                (int)Math.Ceiling(size.Width), (int)Math.Ceiling(size.Height), 96, 96, PixelFormats.Pbgra32);
            bitmap.Render(backdrop);
            bitmap.Freeze();
            return bitmap;
        }

        private void Browse(object sender, RoutedEventArgs eventArgs)
        {
            using (var dialog = new System.Windows.Forms.FolderBrowserDialog())
            {
                dialog.Description = copy.ChooseInstallLocation;
                if (Directory.Exists(directory.Text)) dialog.SelectedPath = directory.Text;
                if (dialog.ShowDialog() == System.Windows.Forms.DialogResult.OK)
                    directory.Text = dialog.SelectedPath;
            }
        }

        private void SetStatusTitle(string text)
        {
            if (title.Text == text) return;
            title.Text = text;
            var peer = UIElementAutomationPeer.FromElement(title);
            if (peer != null) peer.RaiseAutomationEvent(AutomationEvents.LiveRegionChanged);
        }

        private static Visibility When(bool visible)
        {
            return visible ? Visibility.Visible : Visibility.Collapsed;
        }

        private Brush BackgroundBrush()
        {
            try
            {
                using (var stream = OpenInstallerResource("Assets.InstallerBackground.wdp"))
                {
                    var decoder = new WmpBitmapDecoder(
                        stream, BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
                    var image = new ImageBrush(decoder.Frames[0]) { Stretch = Stretch.UniformToFill };
                    image.Freeze();
                    return image;
                }
            }
            catch (Exception error)
            {
                Trace.TraceWarning("Installer background: " + error.Message);
                return (Brush)Resources["Canvas"];
            }
        }

        private static BitmapSource LoadBrandMark()
        {
            using (var stream = OpenInstallerResource("Assets.BrandIcon.png"))
            {
                var decoder = new PngBitmapDecoder(
                    stream, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad);
                var source = decoder.Frames[0];
                source.Freeze();
                return source;
            }
        }

        private static object LoadInstallerXaml(string name)
        {
            var context = new ParserContext { BaseUri = new Uri("pack://application:,,,/") };
            using (var stream = OpenInstallerResource(name)) return XamlReader.Load(stream, context);
        }

        private static Stream OpenInstallerResource(string name)
        {
            var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("AgentSwitchboard.Installer." + name);
            if (stream == null) throw new InvalidDataException("Installer resource is missing: " + name);
            return stream;
        }
    }
}
