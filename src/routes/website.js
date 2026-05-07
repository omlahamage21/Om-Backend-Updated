const express = require('express');
const router = express.Router();

const validate = require('../middleware/validate');
const { authenticate, requireRoles } = require('../middleware/auth');
const v = require('../validations/website');
const c = require('../controllers/websiteController');

router.use(authenticate, requireRoles('master_admin'));

router.get('/overview', c.overview);

router.get('/pages', validate(v.listSchema), c.listPages);
router.post('/pages', validate(v.createPageSchema), c.createPage);
router.put('/pages/:id', validate(v.updatePageSchema), c.updatePage);
router.delete('/pages/:id', c.deletePage);

router.get('/menus', validate(v.listSchema), c.listMenus);
router.post('/menus', validate(v.createMenuSchema), c.createMenu);
router.put('/menus/:id', validate(v.updateMenuSchema), c.updateMenu);
router.delete('/menus/:id', c.deleteMenu);

router.get('/content', validate(v.listSchema), c.listContent);
router.post('/content', validate(v.createContentSchema), c.createContent);
router.put('/content/:id', validate(v.updateContentSchema), c.updateContent);
router.delete('/content/:id', c.deleteContent);

router.get('/media', validate(v.listSchema), c.listMedia);
router.post('/media', validate(v.createMediaSchema), c.createMedia);
router.put('/media/:id', validate(v.updateMediaSchema), c.updateMedia);
router.delete('/media/:id', c.deleteMedia);

router.get('/seo', validate(v.listSchema), c.listSeo);
router.post('/seo', validate(v.createSeoSchema), c.createSeo);
router.put('/seo/:id', validate(v.updateSeoSchema), c.updateSeo);
router.delete('/seo/:id', c.deleteSeo);

router.get('/blog', validate(v.listSchema), c.listBlog);
router.post('/blog', validate(v.createBlogSchema), c.createBlog);
router.put('/blog/:id', validate(v.updateBlogSchema), c.updateBlog);
router.delete('/blog/:id', c.deleteBlog);

router.get('/promotions', validate(v.listSchema), c.listPromotions);
router.post('/promotions', validate(v.createPromotionSchema), c.createPromotion);
router.put('/promotions/:id', validate(v.updatePromotionSchema), c.updatePromotion);
router.delete('/promotions/:id', c.deletePromotion);

router.get('/forms', validate(v.listSchema), c.listForms);
router.post('/forms', validate(v.createFormSchema), c.createForm);
router.put('/forms/:id', validate(v.updateFormSchema), c.updateForm);
router.delete('/forms/:id', c.deleteForm);

router.get('/branding', validate(v.listSchema), c.listBrand);
router.post('/branding', validate(v.createBrandAssetSchema), c.createBrand);
router.put('/branding/:id', validate(v.updateBrandAssetSchema), c.updateBrand);
router.delete('/branding/:id', c.deleteBrand);

router.get('/integrations', validate(v.listSchema), c.listIntegrations);
router.post('/integrations', validate(v.createIntegrationSchema), c.createIntegration);
router.put('/integrations/:id', validate(v.updateIntegrationSchema), c.updateIntegration);
router.delete('/integrations/:id', c.deleteIntegration);

router.get('/analytics', validate(v.listSchema), c.listAnalytics);
router.post('/analytics', validate(v.createAnalyticsSchema), c.createAnalytics);
router.put('/analytics/:id', validate(v.updateAnalyticsSchema), c.updateAnalytics);
router.delete('/analytics/:id', c.deleteAnalytics);

module.exports = router;

