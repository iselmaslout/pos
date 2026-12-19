app_name = "atlas_pos"
app_title = "Atlas POS"
app_publisher = "Atlas POS"
app_description = "Secure POS integration boundary for ERPNext"
app_email = "engineering@atlas-pos.local"
app_license = "MIT"
required_apps = ["erpnext"]

after_install = "atlas_pos.setup.lifecycle.after_install"
after_migrate = "atlas_pos.setup.lifecycle.after_migrate"

